"""A Long Stay Discount follows the length of the stay when its dates change: a
stay made too short for it goes back to the price agreed before the discount,
on the nights already billed too, and never to today's price."""

from __future__ import annotations

import frappe
from frappe.utils import flt

from kamra import api, settings
from kamra import folio as folio_mod
from kamra.checkout import apply_early_departure
from kamra.tests.audit_fixtures import (
	PROP_A,
	TODAY,
	AuditTestCase,
	d,
	make_property,
	make_reservation,
	make_room,
	make_room_type,
)

BEFORE, TODAYS_PRICE = 3080.0, 6500.0


class LongStayResizeTest(AuditTestCase):
	properties = (PROP_A,)

	def setUp(self):
		super().setUp()
		self.at(TODAY, "kamra.folio", "kamra.business_date", "kamra.ledger", "kamra.checkout")

	def hotel(self, nights=7, billed=0, price=BEFORE, before_booking=None, **fields):
		"""A stay from `billed` nights ago, in a hotel that gives 10% off 7+
		nights and 5% off 4+."""
		make_property(PROP_A, business_date=TODAY, **fields)
		self.rt = make_room_type(PROP_A, "STD", base_price=price)
		for doctype in ("Long Stay Discount", "Rate Guardrail"):
			frappe.db.delete(doctype, {"property": PROP_A})
		for least, percent in ((4, 5), (7, 10)):
			frappe.get_doc({"doctype": "Long Stay Discount", "property": PROP_A,
			                "min_nights": least, "discount_percent": percent}).insert()
		if before_booking:
			before_booking()
		self.arrival = -billed
		self.res = make_reservation(PROP_A, self.rt, d(-billed), d(nights - billed), status="Checked In",
		                            room=make_room(PROP_A, self.rt, "101"), auto_price=1)
		for i in range(billed):
			folio_mod.post_room_night(self.res, d(i - billed))
		self.price(TODAYS_PRICE)

	def price(self, amount):
		frappe.db.set_value("Room Type", self.rt, "base_price", amount)
		frappe.clear_document_cache("Room Type", self.rt)

	def stay(self, nights):
		"""New check-out: the preview, the save and the bill all say the same."""
		dates = (self.res.name, d(self.arrival), d(self.arrival + nights))
		shown = api.amend_stay_preview(*dates)["new_amount"]
		api.amend_stay(*dates, confirm_price=1)
		self.res = frappe.get_doc("Reservation", self.res.name)
		self.assertAlmostEqual(flt(self.res.amount_after_tax), shown, places=2)

	def rates(self):
		return [flt(n.rate, 2) for n in sorted(self.res.night_rates, key=lambda n: str(n.stay_date))]

	def assert_bill_matches(self):
		folio_mod.post_remaining_nights(self.res)
		billed = sum(frappe.get_all("Folio", filters={"reservation": self.res.name}, pluck="grand_total"))
		self.assertAlmostEqual(flt(self.res.amount_after_tax), billed, delta=0.02)

	def test_too_short_goes_back_to_the_agreed_price(self):
		self.hotel()
		self.assertEqual(self.rates(), [2772] * 7)
		self.stay(3)
		self.assertEqual(self.rates(), [BEFORE] * 3)
		self.assert_bill_matches()

	def test_nights_already_billed_lose_it_too(self):
		self.hotel(billed=2)
		self.stay(3)
		self.assertEqual(self.rates(), [BEFORE] * 3)
		self.stay(2)  # not taken off twice
		self.assertEqual(self.rates(), [BEFORE] * 2)
		self.assert_bill_matches()

	def test_a_smaller_discount_replaces_a_larger_one(self):
		self.hotel(billed=1)
		self.stay(5)
		self.assertEqual(self.rates(), [2926] * 5)
		self.stay(3)
		self.assertEqual(self.rates(), [BEFORE] * 3)
		self.assert_bill_matches()

	def test_the_same_discount_keeps_the_price(self):
		self.hotel(nights=9)
		self.stay(7)
		self.assertEqual(self.rates(), [2772] * 7)

	def test_a_longer_stay_earns_it_on_the_agreed_price(self):
		self.hotel(nights=3)
		self.stay(7)
		self.assertEqual(self.rates(), [2772] * 3 + [5850] * 4)
		self.stay(3)
		self.assertEqual(self.rates(), [BEFORE] * 3)
		self.assert_bill_matches()

	def test_rates_with_tax_inside(self):
		self.hotel(billed=1, rates_include_tax=1)
		self.stay(3)
		for n in self.res.night_rates:
			self.assertAlmostEqual(flt(n.rate) * (1 + flt(n.gst_rate) / 100), BEFORE, delta=0.02)
		self.assert_bill_matches()

	def test_a_levy_follows_the_price(self):
		self.hotel(billed=2, room_levy_percent=10, room_levy_taxable=1)
		self.stay(3)
		self.assertEqual(self.rates(), [BEFORE] * 3)
		self.assert_bill_matches()

	def test_a_night_held_at_the_lowest_price_had_less_taken_off(self):
		def floor():
			frappe.get_doc({"doctype": "Rate Guardrail", "property": PROP_A,
			                "guardrail_name": "UT floor", "floor_price": 3000, "ceiling_price": 9000}).insert()
		self.hotel(before_booking=floor)
		self.assertEqual(self.rates(), [3000] * 7)
		self.stay(3)
		self.assertEqual(self.rates(), [BEFORE] * 3)

	def test_leaving_early_with_every_unused_night_charged_keeps_it(self):
		for fee, rate in (("All Nights", 2772), ("None", BEFORE)):
			with self.subTest(fee=fee):
				frappe.db.savepoint("ut_fee")
				self.hotel(billed=2)
				settings.write_kv(PROP_A, "early_departure_fee", fee)
				settings.clear_cache(PROP_A)
				apply_early_departure(self.res.name, "UT leaving")
				self.res = frappe.get_doc("Reservation", self.res.name)
				self.assertEqual(self.rates(), [rate] * 2)
				frappe.db.rollback(save_point="ut_fee")
				settings.clear_cache(PROP_A)
