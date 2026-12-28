"""A room a guest leaves without checking out (a room move, or a check-in made by
mistake and reversed) turns Dirty and goes on housekeeping's list."""

import frappe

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


class TestCleanAfterLeavingRoom(AuditTestCase):
	properties = (PROP_A,)

	def setUp(self):
		super().setUp()
		self.at(TODAY, "kamra.folio", "kamra.business_date", "kamra.ledger")
		make_property(PROP_A, business_date=TODAY)
		rt = make_room_type(PROP_A, "STD", base_price=1000)
		self.old, self.new = (make_room(PROP_A, rt, n) for n in ("101", "102"))
		for room in (self.old, self.new):
			frappe.db.set_value("Room", room, "housekeeping_status", "Clean")
		self.res = make_reservation(PROP_A, rt, TODAY, d(2), status="Checked In", room=self.old)
		frappe.db.set_value("Reservation", self.res.name, "checked_in_at", f"{TODAY} 10:00:00")

	def cleans(self, room):
		return frappe.get_all("Housekeeping Task", fields=["status", "priority", "reservation"],
		                      filters={"room": room, "task_type": "Checkout Clean"})

	def move(self):
		api.move_reservation(self.res.name, self.new, reason="AC not working", confirm_price=1)

	def test_a_room_move_sends_a_clean_for_the_old_room_only(self):
		self.move()
		self.assertEqual(frappe.db.get_value("Room", self.old, "housekeeping_status"), "Dirty")
		self.assertEqual(self.cleans(self.old), [
			{"status": "Pending", "priority": "High", "reservation": self.res.name}])
		self.assertEqual(self.cleans(self.new), [])

	def test_a_move_before_arrival_sends_none(self):
		api.reverse_check_in(self.res.name, "Wrong guest")
		frappe.db.delete("Housekeeping Task", {"room": self.old})
		self.move()
		self.assertEqual(self.cleans(self.old), [])

	def test_a_reversed_check_in_sends_a_clean(self):
		api.reverse_check_in(self.res.name, "Wrong guest")
		self.assertEqual(len(self.cleans(self.old)), 1)

	def test_a_clean_already_open_is_not_doubled(self):
		frappe.get_doc({"doctype": "Housekeeping Task", "property": PROP_A, "room": self.old,
		                "task_type": "Checkout Clean", "status": "Pending"}).insert(ignore_permissions=True)
		self.move()
		self.assertEqual(len(self.cleans(self.old)), 1)

	def test_undoing_the_check_out_keeps_the_clean_of_the_room_left_earlier(self):
		self.move()
		doc = frappe.get_doc("Reservation", self.res.name)
		doc.handle_check_out()
		self.assertEqual(len(self.cleans(self.new)), 1)
		doc.handle_reinstate()
		self.assertEqual(self.cleans(self.new), [])
		self.assertEqual(len(self.cleans(self.old)), 1)
