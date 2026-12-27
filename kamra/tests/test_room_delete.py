"""A room added by mistake can be deleted; a room with any history can't."""

from __future__ import annotations

import frappe

from kamra.siu.units import ensure_individual_siu, ensure_whole_property_siu
from kamra.tests.audit_fixtures import (
	PROP_A, TODAY, AuditTestCase, d, make_property, make_reservation, make_room, make_room_type,
)


class TestRoomDelete(AuditTestCase):
	properties = (PROP_A,)

	def setUp(self):
		super().setUp()
		make_property(PROP_A, business_date=TODAY)
		self.rt = make_room_type(PROP_A, "RDA", base_price=900)

	def new_room(self, number):
		room = make_room(PROP_A, self.rt, number)
		return room, ensure_individual_siu(room)

	def refuses(self, room, unit, because="Reservation"):
		with self.assertRaises(frappe.LinkExistsError) as refused:
			frappe.delete_doc("Room", room)
		self.assertIn(because, str(refused.exception))
		self.assertTrue(frappe.db.exists("Room", room))
		# nothing of the room was taken apart on the way
		self.assertTrue(frappe.db.exists("Sellable Unit Room", {"parent": unit, "room": room}))

	def test_unused_room_goes_with_its_sellable_unit(self):
		room, unit = self.new_room("RD101")
		frappe.delete_doc("Room", room)
		self.assertFalse(frappe.db.exists("Room", room))
		self.assertFalse(frappe.db.exists("Sellable Unit", unit))
		self.assertFalse(frappe.db.exists("Sellable Unit Room", {"room": room}))

	def test_the_number_can_be_used_again(self):
		room, _unit = self.new_room("RD102")
		frappe.delete_doc("Room", room)
		again, unit = self.new_room("RD102")
		self.assertTrue(frappe.db.exists("Sellable Unit Room", {"parent": unit, "room": again}))

	def test_connecting_room_is_unlinked(self):
		room, _unit = self.new_room("RD103")
		other, _unit = self.new_room("RD104")
		doc = frappe.get_doc("Room", room)
		doc.connects_to = other
		doc.save(ignore_permissions=True)
		self.assertEqual(frappe.db.get_value("Room", other, "connects_to"), room)
		frappe.delete_doc("Room", room)
		self.assertFalse(frappe.db.get_value("Room", other, "connects_to"))

	def test_booked_room_stays_even_after_the_booking_is_cancelled(self):
		room, unit = self.new_room("RD105")
		res = make_reservation(PROP_A, self.rt, d(1), d(2), room=room)
		self.refuses(room, unit)
		name = res if isinstance(res, str) else res.name
		frappe.db.set_value("Reservation", name, "status", "Cancelled")
		self.refuses(room, unit)

	def test_booking_moved_to_another_room_still_protects_the_unit(self):
		room, unit = self.new_room("RD106")
		other, _unit = self.new_room("RD107")
		res = make_reservation(PROP_A, self.rt, d(1), d(2), room=other)
		name = res if isinstance(res, str) else res.name
		frappe.db.set_value("Reservation", name, "sellable_unit", unit)
		self.refuses(room, unit)

	def test_room_with_a_task_stays(self):
		room, unit = self.new_room("RD108")
		frappe.get_doc({
			"doctype": "Housekeeping Task", "property": PROP_A, "room": room,
		}).insert(ignore_permissions=True)
		self.refuses(room, unit, because="Housekeeping Task")

	def test_refused_delete_keeps_the_connecting_door(self):
		room, unit = self.new_room("RD109")
		other, _unit = self.new_room("RD110")
		doc = frappe.get_doc("Room", room)
		doc.connects_to = other
		doc.save(ignore_permissions=True)
		make_reservation(PROP_A, self.rt, d(1), d(2), room=room)
		self.refuses(room, unit)
		self.assertEqual(frappe.db.get_value("Room", other, "connects_to"), room)

	def test_villa_keeps_its_other_rooms(self):
		villa = make_room_type(PROP_A, "RDV", base_price=9000)
		frappe.db.set_value("Room Type", villa, "room_category", "Villa")
		one = make_room(PROP_A, villa, "RD111")
		two = make_room(PROP_A, villa, "RD112")
		unit = ensure_whole_property_siu(villa)
		self.assertTrue(frappe.db.exists("Sellable Unit Room", {"parent": unit, "room": one}))
		frappe.delete_doc("Room", one)
		self.assertFalse(frappe.db.exists("Room", one))
		self.assertTrue(frappe.db.exists("Sellable Unit Room", {"parent": unit, "room": two}))
