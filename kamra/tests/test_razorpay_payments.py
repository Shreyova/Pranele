"""A deposit paid through a real Razorpay link (the PMS's own Test mode off).

Razorpay is a stand-in here: requests.post is patched, and the keys and
webhook secret are made up. Nothing leaves the machine.
"""

from __future__ import annotations

import hashlib
import hmac
import json
from unittest.mock import MagicMock, patch

import frappe

from kamra import api, payments
from kamra.tests.audit_fixtures import (
	PROP_A,
	AuditTestCase,
	d,
	guest_folio,
	make_guest,
	make_property,
	make_reservation,
	make_room_type,
)

KEY_ID, KEY_SECRET, WEBHOOK_SECRET = "rzp_test_UT", "ut-key-secret", "ut-webhook-secret"
LINK_ID, LINK_URL = "plink_UTdeposit", "https://rzp.io/rzp/UTdeposit"


def reply(status: int, body: dict) -> MagicMock:
	res = MagicMock(status_code=status)
	res.json.return_value = body
	return res


class TestRazorpayDeposit(AuditTestCase):
	def setUp(self):
		super().setUp()
		make_property(PROP_A)
		frappe.db.delete("Payment Gateway Settings", {"property": PROP_A})
		self.gateway = frappe.get_doc({
			"doctype": "Payment Gateway Settings", "property": PROP_A, "gateway": "Razorpay",
			"enabled": 1, "test_mode": 0, "key_id": KEY_ID, "key_secret": KEY_SECRET,
			"webhook_secret": WEBHOOK_SECRET}).insert(ignore_permissions=True)
		self.res = make_reservation(
			PROP_A, make_room_type(PROP_A), d(5), d(6),
			guest=make_guest("UT Razorpay", phone="+919800077011"))

	def ask(self, amount: float = 1000, answer: MagicMock | None = None):
		"""The desk's Send payment link. Returns its answer and the call to Razorpay."""
		answer = answer or reply(200, {"id": LINK_ID, "short_url": LINK_URL})
		with patch("requests.post", return_value=answer) as post:
			out = api.deposit_payment_link(self.res.name, amount=amount)
		return out, post

	def event(self, name: str, entity: str = "payment_link", **fields) -> bytes:
		return json.dumps({"event": name, "payload": {entity: {"entity": {
			"id": LINK_ID, "amount": 100000,
			"notes": {"folio": guest_folio(self.res.name), "property": PROP_A},
			**fields}}}}).encode()

	def hook(self, body: bytes, secret: str = WEBHOOK_SECRET) -> dict:
		signature = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
		return payments.handle_webhook("Razorpay", body, {"x-razorpay-signature": signature})

	def paid(self) -> list[tuple]:
		return [(p.payment_kind, p.mode, p.amount, p.reference)
		        for p in frappe.get_doc("Folio", guest_folio(self.res.name)).payments]

	def advance(self) -> float:
		return float(frappe.db.get_value("Reservation", self.res.name, "advance_paid") or 0)

	def test_the_link_is_asked_from_razorpay_with_the_hotels_keys(self):
		out, post = self.ask()
		self.assertEqual((out["url"], out["test_mode"]), (LINK_URL, False))
		self.assertIn(LINK_URL, out["message"])
		post.assert_called_once()
		self.assertEqual(post.call_args.args[0], "https://api.razorpay.com/v1/payment_links")
		self.assertEqual(post.call_args.kwargs["auth"], (KEY_ID, KEY_SECRET))
		body = post.call_args.kwargs["json"]
		folio = guest_folio(self.res.name)
		self.assertEqual((body["amount"], body["currency"]), (100000, "INR"))  # paise
		self.assertEqual(body["notes"], {"folio": folio, "property": PROP_A})
		self.assertEqual(body["notify"], {"sms": True, "email": False})  # phone only on file
		self.assertEqual(frappe.db.get_value("Folio", folio, "payment_link_id"), LINK_ID)
		# asking for money is not receiving it
		self.assertEqual((self.paid(), self.advance()), ([], 0))

	def test_a_paid_link_reaches_the_booking_and_the_bill_once(self):
		self.ask()
		body = self.event("payment_link.paid", amount_paid=100000)
		self.assertTrue(self.hook(body)["posted"])
		self.assertFalse(self.hook(body)["posted"])  # Razorpay sends an event again
		self.assertEqual(self.paid(), [("Advance", "Payment Link", 1000, LINK_ID)])
		self.assertEqual(self.advance(), 1000)
		folio = guest_folio(self.res.name)
		self.assertEqual(float(frappe.db.get_value("Folio", folio, "balance")), -1000)
		self.assertEqual(frappe.get_all("Folio Ledger Entry", filters={"folio": folio},
		                                pluck="credit"), [1000])

	def test_a_failed_attempt_adds_nothing_and_the_guest_can_still_pay(self):
		self.ask()
		for name, entity in (("payment.failed", "payment"), ("payment_link.expired", "payment_link"),
		                     ("payment_link.cancelled", "payment_link")):
			self.assertEqual(self.hook(self.event(name, entity)), {"ignored": True})
		self.assertEqual((self.paid(), self.advance()), ([], 0))
		self.assertTrue(self.hook(self.event("payment_link.paid", amount_paid=100000))["posted"])
		self.assertEqual(self.advance(), 1000)

	def test_a_notice_not_signed_with_the_webhook_secret_is_refused(self):
		self.ask()
		body = self.event("payment_link.paid", amount_paid=100000)
		with self.assertRaises(frappe.PermissionError):
			self.hook(body, secret="another-secret")
		with self.assertRaises(frappe.PermissionError):
			payments.handle_webhook("Razorpay", body, {})
		# no secret saved: refused, also when signed with an empty one
		self.gateway.webhook_secret = ""
		self.gateway.save(ignore_permissions=True)
		with self.assertRaises(frappe.PermissionError):
			self.hook(body, secret="")
		self.assertEqual((self.paid(), self.advance()), ([], 0))

	def test_a_refusal_by_razorpay_is_shown_and_saves_no_link(self):
		with self.assertRaisesRegex(frappe.ValidationError, "Authentication failed"):
			self.ask(answer=reply(401, {"error": {"description": "Authentication failed"}}))
		folio = guest_folio(self.res.name)
		self.assertFalse(folio and frappe.db.get_value("Folio", folio, "payment_link_id"))
