# Copyright (c) 2026, Shreyova and contributors
# For license information, please see license.txt

"""What a hosted plan includes: storage, staff logins and AI tokens.

Whoever hosts the site sets the numbers in site config, beside the plan's
modules (kamra_allowed_modules). A key that isn't set means no limit, so a
self-hosted site is never limited:

    kamra_storage_limit_mb   uploaded files, in MB
    kamra_user_limit         staff who can sign in
    kamra_ai_token_limit     tokens a month on the platform's own AI key
                             (kamra_agent_api_key); a hotel using its own
                             key pays its provider itself and isn't counted

Reaching a limit stops new uploads, new logins or AI answers. It never stops
a booking, a check-in or a bill, and nothing already there is removed.
"""

import json

import frappe
from frappe import _
from frappe.utils import cint, get_first_day, nowdate

from kamra.file_privacy import PRIVATE_FOR
from kamra.install import AGENT_EMAIL
from kamra.service_accounts import DOMAIN as SERVICE_DOMAIN

MB = 1024 * 1024
WARN_AT = 80  # percent
CONFIG = {
	"storage": "kamra_storage_limit_mb",
	"users": "kamra_user_limit",
	"ai": "kamra_ai_token_limit",
}


class PlanLimitReached(frappe.ValidationError):
	pass


def limit(kind: str) -> int | None:
	"""The plan's number, or None for no limit. 0 is a limit: none included."""
	raw = frappe.conf.get(CONFIG[kind])
	return None if raw in (None, "") else max(cint(raw), 0)


# --- storage -----------------------------------------------------------------


def storage_used() -> int:
	"""Bytes of uploaded files. Frappe keeps one copy of a file attached twice."""
	return cint(frappe.db.sql("""
		SELECT SUM(size) FROM (
			SELECT MAX(file_size) AS size FROM `tabFile`
			WHERE is_folder = 0
			  AND (file_url LIKE '/files/%%' OR file_url LIKE '/private/files/%%')
			GROUP BY file_url) f""")[0][0])


def check_storage(doc, method=None) -> None:
	"""File before_insert. Files for a guest, a stay or a bill always go
	through, and so does anything a background job writes."""
	cap = limit("storage")
	if (cap is None or doc.is_folder or not cint(doc.file_size)
	        or doc.attached_to_doctype in PRIVATE_FOR
	        or not getattr(frappe.local, "request", None)):
		return
	if frappe.db.exists("File", {"file_url": doc.file_url}):
		return  # the same content is stored already
	if storage_used() + cint(doc.file_size) > cap * MB:
		frappe.throw(
			_("Your plan's storage is full ({0} MB). Delete files you no longer need, or upgrade your plan. "
			  "Bookings, check-in and billing keep working.").format(cap),
			PlanLimitReached, title=_("Storage is full"))


# --- staff logins ------------------------------------------------------------


def _takes_a_login(user) -> bool:
	name = (user.get("name") or user.get("email") or "").lower()
	return bool(cint(user.get("enabled")) and user.get("user_type") == "System User"
	            and name not in ("administrator", "guest", AGENT_EMAIL)
	            and not name.endswith(SERVICE_DOMAIN))


def users_used() -> int:
	return sum(_takes_a_login(u) for u in frappe.get_all(
		"User", filters={"enabled": 1, "user_type": "System User"},
		fields=["name", "enabled", "user_type"]))


def check_users(doc, method=None) -> None:
	"""User validate: a new login, or one switched back on. Changing someone
	who already has one is always allowed, over the limit or not."""
	cap = limit("users")
	if cap is None or not _takes_a_login(doc):
		return
	before = None if doc.is_new() else frappe.db.get_value(
		"User", doc.name, ["name", "enabled", "user_type"], as_dict=True)
	if before and _takes_a_login(before):
		return
	if users_used() >= cap:
		frappe.throw(
			_("Your plan includes {0} staff logins and all are in use. Switch off one you no longer need, "
			  "or upgrade your plan.").format(cap),
			PlanLimitReached, title=_("No staff logins left"))


# --- AI tokens ---------------------------------------------------------------


def on_platform_key(api_key: str | None) -> bool:
	platform = frappe.conf.get("kamra_agent_api_key")
	return bool(platform and api_key == platform)


def _month() -> str:
	return nowdate()[:7]


def ai_used() -> int:
	return cint(frappe.db.get_value("AI Usage", _month(), "tokens"))


def ai_limit_message(api_key: str | None) -> str | None:
	"""Why the agent can't answer now, or None when it can."""
	cap = limit("ai")
	if cap is None or not on_platform_key(api_key) or ai_used() < cap:
		return None
	return _("This month's AI allowance is used up. It starts again on the 1st. "
	         "Everything else keeps working.")


def add_ai_tokens(tokens: int) -> None:
	now = frappe.utils.now()
	# one statement, so two chats finishing together both count
	frappe.db.sql("""
		INSERT INTO `tabAI Usage` (name, month, tokens, creation, modified, owner, modified_by)
		VALUES (%(month)s, %(month)s, %(tokens)s, %(now)s, %(now)s, 'Administrator', 'Administrator')
		ON DUPLICATE KEY UPDATE tokens = tokens + VALUES(tokens), modified = VALUES(modified)""",
		{"month": _month(), "tokens": tokens, "now": now})


class AiMeter:
	"""Adds up one question's tokens and saves them once the answer has gone
	out, so a streamed answer and one that failed halfway are counted too.
	Does nothing on a hotel's own key."""

	def __init__(self, api_key: str | None):
		self.on = on_platform_key(api_key)
		self.tokens = 0
		if self.on:
			frappe.local.request.after_response.add(self.save)

	def save(self) -> None:
		if self.tokens:
			add_ai_tokens(self.tokens)
			frappe.db.commit()  # nosemgrep: frappe-manual-commit -- runs after the response, when the request's own commit is over

	def count(self, usage: dict | None, body: dict, answer: str) -> None:
		"""`usage` is the provider's own figure. One that sends none is
		counted at about 4 characters a token."""
		if self.on:
			self.tokens += cint((usage or {}).get("total_tokens")) or (
				len(json.dumps([body.get("messages"), body.get("tools")], default=str)) + len(answer)) // 4

	def stream(self, lines, body: dict):
		"""The provider's stream lines, unchanged, counted as they pass (also
		when the reader stops halfway)."""
		usage, answer = None, []
		try:
			for raw in lines:
				if self.on and raw.startswith(b"data: {"):
					try:
						chunk = json.loads(raw[6:])
						usage = chunk.get("usage") or usage
						answer.append(chunk["choices"][0]["delta"].get("content") or "")
					except (ValueError, KeyError, IndexError, TypeError, AttributeError):
						pass
				yield raw
		finally:
			self.count(usage, body, "".join(answer))


# --- what Settings shows -----------------------------------------------------


def usage() -> list[dict]:
	"""Each limit the plan sets, with what is used. Storage is in MB."""
	used = {
		"storage": lambda: round(storage_used() / MB, 1),
		"users": users_used,
		"ai": ai_used,
	}
	out = []
	for kind, count in used.items():
		cap = limit(kind)
		if cap is None:
			continue
		n = count()
		pct = round(100 * n / cap) if cap else 100
		out.append({"kind": kind, "used": n, "limit": cap, "percent": pct,
		            "state": "full" if n >= cap else "near" if pct >= WARN_AT else "ok"})
	return out
