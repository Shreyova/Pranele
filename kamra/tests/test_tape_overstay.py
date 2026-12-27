"""The room plan keeps a guest who should have left: their bar shows the
overstay, whatever day the plan opens on."""

from __future__ import annotations

from kamra import api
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


class TestTapeOverstay(AuditTestCase):
	properties = (PROP_A,)

	def setUp(self):
		super().setUp()
		make_property(PROP_A, business_date=TODAY)
		self.rt = make_room_type(PROP_A, "STD", base_price=1000)
		self.room = make_room(PROP_A, self.rt, "101")

	def shown(self, start):
		rooms = api.tape_chart(PROP_A, start, 7)["rooms"]
		return {b["name"]: b["overstay"] for r in rooms for b in r["bookings"]}

	def test_a_guest_past_their_last_day_stays_on_the_plan(self):
		late = make_reservation(PROP_A, self.rt, d(-4), d(-2), status="Checked In", room=self.room)
		for start in (d(-3), d(-1), d(0)):
			self.assertEqual(self.shown(start), {late.name: 1}, start)
		self.assertEqual(self.shown(d(1)), {}, "a plan of later days has no overstay on it")

	def test_leaving_today_is_not_an_overstay(self):
		res = make_reservation(PROP_A, self.rt, d(-2), d(0), status="Checked In", room=self.room)
		self.assertEqual(self.shown(d(-1)), {res.name: 0})
