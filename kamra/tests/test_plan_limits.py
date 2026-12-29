"""What a hosted plan limits: storage, staff logins and AI tokens
(kamra.plan_limits). Without the site config keys nothing is limited."""

from __future__ import annotations

import json
from types import SimpleNamespace
from unittest.mock import patch

import frappe
from frappe.utils import CallbackManager
from werkzeug.test import EnvironBuilder
from werkzeug.wrappers import Request

from kamra import assistant, plan_limits
from kamra.tests.audit_fixtures import PROP_A, AuditTestCase, make_guest, make_property

KEY = "sk-platform-test"
TODAY = "2031-03-12"


class PlanLimitsTestCase(AuditTestCase):
	def setUp(self):
		super().setUp()
		make_property(PROP_A)
		self.request = Request(EnvironBuilder(method="POST").get_environ())
		self.request.after_response = CallbackManager()
		self.enterContext(patch.object(frappe.local, "request", self.request, create=True))

	def conf(self, **values):
		keys = dict.fromkeys(plan_limits.CONFIG.values())
		return patch.dict(frappe.local.conf, {**keys, **values})


class TestStorage(PlanLimitsTestCase):
	def upload(self, content, **values):
		return frappe.get_doc({"doctype": "File", "file_name": "ut-plan.txt", "is_private": 1,
		                       "content": content, **values}).insert(ignore_permissions=True)

	def used_mb(self):
		return plan_limits.storage_used() / plan_limits.MB

	def test_no_limit_takes_any_file(self):
		with self.conf():
			self.assertTrue(self.upload(frappe.generate_hash(length=40)).name)

	def test_a_full_plan_refuses_new_files_only(self):
		with self.conf():
			first = self.upload(frappe.generate_hash(length=40))
		with self.conf(kamra_storage_limit_mb=0):
			with self.assertRaises(plan_limits.PlanLimitReached):
				self.upload(frappe.generate_hash(length=40))
			# stored once already: takes no room
			self.assertEqual(self.upload(first.get_content()).file_url, first.file_url)

	def test_counts_the_file_being_added(self):
		cap = int(self.used_mb()) + 1
		with self.conf(kamra_storage_limit_mb=cap):
			self.upload("a" * 1000)
			with self.assertRaises(plan_limits.PlanLimitReached):
				self.upload("b" * plan_limits.MB)

	def test_a_file_attached_twice_counts_once(self):
		content = frappe.generate_hash(length=5000)
		self.upload(content)
		before = plan_limits.storage_used()
		self.upload(content)
		self.assertEqual(plan_limits.storage_used(), before)

	def test_guest_papers_and_background_jobs_go_through(self):
		guest = make_guest("UT Plan Guest")
		with self.conf(kamra_storage_limit_mb=0):
			self.assertTrue(self.upload(frappe.generate_hash(length=40),
			                            attached_to_doctype="Guest", attached_to_name=guest).name)
			with patch.object(frappe.local, "request", None):
				self.assertTrue(self.upload(frappe.generate_hash(length=40)).name)


class TestStaffLogins(PlanLimitsTestCase):
	def staff(self, email, enabled=1):
		return frappe.get_doc({
			"doctype": "User", "email": email, "first_name": "UT", "enabled": enabled,
			"send_welcome_email": 0, "roles": [{"role": "Front Desk"}],
		}).insert(ignore_permissions=True)

	def test_no_more_than_the_plan(self):
		with self.conf(kamra_user_limit=plan_limits.users_used() + 1):
			first = self.staff("ut-plan-1@example.com")
			with self.assertRaises(plan_limits.PlanLimitReached):
				self.staff("ut-plan-2@example.com")
			# one switched off makes room, and can't come back while it is taken
			first.enabled = 0
			first.save(ignore_permissions=True)
			self.staff("ut-plan-2@example.com")
			first.reload()
			first.enabled = 1
			with self.assertRaises(plan_limits.PlanLimitReached):
				first.save(ignore_permissions=True)

	def test_a_smaller_plan_locks_nobody_out(self):
		user = self.staff("ut-plan-1@example.com")
		with self.conf(kamra_user_limit=0):
			user.first_name = "Renamed"
			user.save(ignore_permissions=True)
			self.assertTrue(user.enabled)

	def test_connected_apps_and_guests_take_no_login(self):
		with self.conf(kamra_user_limit=0):
			self.staff(f"ut-plan{plan_limits.SERVICE_DOMAIN}")
			frappe.get_doc({"doctype": "User", "email": "ut-plan-guest@example.com", "first_name": "UT",
			                "send_welcome_email": 0}).insert(ignore_permissions=True)


def answer(text="ok", usage=None, status=200):
	body = {"choices": [{"message": {"content": text}}]}
	if usage:
		body["usage"] = {"total_tokens": usage}
	return SimpleNamespace(status_code=status, text=json.dumps(body), json=lambda: body)


def streamed(usage=None):
	lines = [b'data: {"choices":[{"delta":{"content":"Hello"}}]}', b"",
	         b"data: {\"choices\":[],\"usage\":%s}" % (json.dumps(usage and {"total_tokens": usage}).encode()),
	         b"data: [DONE]"]
	return SimpleNamespace(status_code=200, text="", iter_lines=lambda: iter(lines))


class TestAiTokens(PlanLimitsTestCase):
	def setUp(self):
		super().setUp()
		self.enterContext(patch.object(plan_limits, "nowdate", return_value=TODAY))
		self.key(KEY)

	def key(self, api_key):
		name = frappe.db.get_value("AI Assistant Settings", {"property": PROP_A})
		doc = frappe.get_doc("AI Assistant Settings", name) if name else frappe.new_doc("AI Assistant Settings")
		doc.update({"property": PROP_A, "enabled": 1, "api_key": api_key, "model": "typed-model",
		            "base_url": "https://typed.example.com/v1"})
		doc.flags.ignore_validate = True
		doc.save(ignore_permissions=True)

	def post(self, *answers):
		return patch.object(assistant.requests, "post", side_effect=list(answers))

	def platform(self, **values):
		return self.conf(kamra_agent_api_key=KEY, kamra_agent_base_url="https://host.example.com/v1",
		                 kamra_agent_model="host-model", **values)

	def finish(self, response=None):
		out = "".join(x if isinstance(x, str) else x.decode() for x in response.response) if response else ""
		self.request.after_response.run()
		return out

	def test_an_answer_is_counted(self):
		with self.platform(), self.post(answer(usage=120)):
			assistant.ask(PROP_A, [{"role": "user", "content": "hi"}])
			self.finish()
		self.assertEqual(plan_limits.ai_used(), 120)

	def test_a_streamed_answer_counts_both_calls(self):
		with self.platform(), self.post(answer(usage=100), streamed(usage=30)) as post:
			out = self.finish(assistant.ask_stream(PROP_A, [{"role": "user", "content": "hi"}]))
		self.assertIn("Hello", out)
		self.assertEqual(plan_limits.ai_used(), 130)
		self.assertEqual(post.call_args.kwargs["json"]["stream_options"], {"include_usage": True})

	def test_a_provider_that_sends_no_usage_is_estimated(self):
		with self.platform(), self.post(streamed()):
			self.finish(assistant.help_ask(PROP_A, [{"role": "user", "content": "hi"}]))
		self.assertGreater(plan_limits.ai_used(), len(assistant.HELP_SYSTEM) // 5)

	def test_a_host_that_refuses_stream_options_is_asked_again_without(self):
		refused = SimpleNamespace(status_code=400, text="Unknown parameter: stream_options")
		with self.platform(), self.post(refused, streamed()) as post:
			out = self.finish(assistant.help_ask(PROP_A, [{"role": "user", "content": "hi"}]))
		self.assertIn("Hello", out)
		self.assertNotIn("stream_options", post.call_args.kwargs["json"])

	def test_the_allowance_stops_every_way_to_ask(self):
		plan_limits.add_ai_tokens(500)
		with self.platform(kamra_ai_token_limit=500), self.post() as post:
			with self.assertRaises(plan_limits.PlanLimitReached):
				assistant.ask(PROP_A, [])
			for ask in (assistant.ask_stream, assistant.help_ask):
				self.assertIn("plan_limit", self.finish(ask(PROP_A, [])))
			post.assert_not_called()

	def test_a_new_month_starts_again(self):
		plan_limits.add_ai_tokens(500)
		with self.platform(kamra_ai_token_limit=500), \
				patch.object(plan_limits, "nowdate", return_value="2031-04-01"):
			self.assertIsNone(plan_limits.ai_limit_message(KEY))

	def test_the_hotels_own_key_is_never_limited_or_counted(self):
		self.key("sk-own")
		with self.platform(kamra_ai_token_limit=0), self.post(answer(usage=120)) as post:
			assistant.ask(PROP_A, [{"role": "user", "content": "hi"}])
			self.finish()
		self.assertEqual(plan_limits.ai_used(), 0)
		self.assertTrue(post.call_args.args[0].startswith("https://typed.example.com"))

	def test_the_platform_key_goes_to_the_platforms_provider_only(self):
		with self.platform(), self.post(answer(usage=1), answer(usage=1)) as post:
			assistant.ask(PROP_A, [{"role": "user", "content": "hi"}])
			assistant.test_connection(PROP_A)
		for call in post.call_args_list:
			self.assertTrue(call.args[0].startswith("https://host.example.com"))
			self.assertEqual(call.kwargs["json"]["model"], "host-model")


class TestUsage(PlanLimitsTestCase):
	def test_shows_only_what_the_plan_limits(self):
		with self.conf():
			self.assertEqual(plan_limits.usage(), [])
		with self.conf(kamra_ai_token_limit=100), patch.object(plan_limits, "ai_used", return_value=80):
			self.assertEqual(plan_limits.usage(), [
				{"kind": "ai", "used": 80, "limit": 100, "percent": 80, "state": "near"}])

	def test_none_included_is_full(self):
		with self.conf(kamra_ai_token_limit=0), patch.object(plan_limits, "ai_used", return_value=0):
			self.assertEqual(plan_limits.usage()[0]["state"], "full")
