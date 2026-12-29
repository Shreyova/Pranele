"""Housekeeping Board bulk actions: one call for many rooms, each room checked
by the single-room rules, a refused room reported without stopping the rest."""

from __future__ import annotations

from unittest.mock import patch

import frappe

from kamra import api
from kamra.tests.audit_fixtures import PROP_A, TODAY, AuditTestCase, ensure_user, make_property, make_room, make_room_type

MAID = "ut.hkbulk.maid@test.local"
SUPERVISOR = "ut.hkbulk.sup@test.local"


class HkBulkTestCase(AuditTestCase):
	properties = (PROP_A,)

	def setUp(self):
		super().setUp()
		make_property(PROP_A, business_date=TODAY)
		rt = make_room_type(PROP_A, "STD", base_price=1000)
		self.rooms = [make_room(PROP_A, rt, n) for n in ("101", "102", "103")]
		for r in self.rooms:
			frappe.db.set_value("Room", r, "housekeeping_status", "Dirty")
		ensure_user(MAID, ["Housekeeping"])
		ensure_user(SUPERVISOR, ["Housekeeping Supervisor"])
		self._stack.enter_context(patch("kamra.housekeeping._notify_role"))
		self.pings = self._stack.enter_context(patch("kamra.realtime.frappe.publish_realtime"))

	def status(self, room):
		return frappe.db.get_value("Room", room, "housekeeping_status")

	def test_status_for_many_rooms_reports_the_one_refused(self):
		out = api.hk_bulk_update(self.rooms[:2] + ["NO-SUCH-ROOM"], "status", status="Inspected")
		self.assertEqual(out["done"], self.rooms[:2])
		self.assertEqual([f["room"] for f in out["failed"]], ["NO-SUCH-ROOM"])
		self.assertIn("not found", out["failed"][0]["error"])
		self.assertFalse(out["ok"])
		self.assertEqual([self.status(r) for r in self.rooms], ["Inspected", "Inspected", "Dirty"])
		# other open boards are told, as for a single change
		rooms_pinged = {c.args[1]["name"] for c in self.pings.call_args_list
		                if c.args[0] == "kamra_changed" and c.args[1]["doctype"] == "Room"}
		self.assertEqual(rooms_pinged, set(self.rooms[:2]))

	def test_an_attendant_keeps_the_single_room_limits(self):
		frappe.set_user(MAID)  # nosemgrep: frappe-setuser -- test fixture
		out = api.hk_bulk_update(self.rooms, "status", status="Out of Order")
		self.assertEqual(out["done"], [])
		self.assertEqual(len(out["failed"]), 3)
		self.assertIn("supervisor", out["failed"][0]["error"])
		self.assertEqual({self.status(r) for r in self.rooms}, {"Dirty"})
		out = api.hk_bulk_update(frappe.as_json(self.rooms), "status", status="Clean")
		self.assertTrue(out["ok"])
		self.assertEqual({self.status(r) for r in self.rooms}, {"Clean"})
		frappe.set_user("Administrator")  # nosemgrep: frappe-setuser -- test fixture
		frappe.get_doc({"doctype": "Housekeeping Task", "property": PROP_A,
		                "room": self.rooms[0], "task_type": "Checkout Clean",
		                "priority": "High", "status": "Pending"}).insert(ignore_permissions=True)
		frappe.set_user(MAID)  # nosemgrep: frappe-setuser -- test fixture
		for action in ("assign", "unassign"):  # handing out work is the supervisor's
			out = api.hk_bulk_update(self.rooms[:1], action, user=MAID)
			self.assertIn("supervisor", out["failed"][0]["error"])
		self.assertFalse(frappe.db.get_all("Housekeeping Task", {"assigned_to_user": MAID}))

	def test_assign_and_clear_the_open_task_of_each_room(self):
		task = frappe.get_doc({"doctype": "Housekeeping Task", "property": PROP_A,
		                       "room": self.rooms[0], "task_type": "Checkout Clean",
		                       "priority": "High", "status": "Pending"}
		                      ).insert(ignore_permissions=True).name
		frappe.set_user(SUPERVISOR)  # nosemgrep: frappe-setuser -- test fixture
		out = api.hk_bulk_update(self.rooms[:2], "assign", user=MAID)
		self.assertEqual(out["done"], [self.rooms[0]])
		self.assertEqual(out["failed"][0]["room"], self.rooms[1])
		self.assertIn("no open housekeeping task", out["failed"][0]["error"])
		self.assertEqual(frappe.db.get_value("Housekeeping Task", task,
		                                     ["assigned_to_user", "assignment_status"]),
		                 (MAID, "Assigned"))
		# not housekeeping staff here: refused per room, as the single assign is
		out = api.hk_bulk_update(self.rooms[:1], "assign", user="Administrator")
		self.assertIn("not housekeeping staff", out["failed"][0]["error"])
		out = api.hk_bulk_update(self.rooms[:1], "unassign")
		self.assertTrue(out["ok"])
		self.assertEqual(frappe.db.get_value("Housekeeping Task", task,
		                                     ["assigned_to_user", "assignment_status"]),
		                 (None, "Unassigned"))

	def task(self, room, task_type="Checkout Clean", status="Pending"):
		return frappe.get_doc({"doctype": "Housekeeping Task", "property": PROP_A, "room": room,
		                       "task_type": task_type, "priority": "High", "status": status}
		                      ).insert(ignore_permissions=True).name

	def tasks(self, room):
		return dict(frappe.get_all("Housekeeping Task", {"room": room}, ["task_type", "status"], as_list=True))

	def test_a_supervisor_marking_a_room_clean_finishes_its_cleaning_task(self):
		clean = self.task(self.rooms[0])
		self.task(self.rooms[0], "Deep Clean")
		self.task(self.rooms[1], "Stayover Clean", "In Progress")
		self.task(self.rooms[2])
		frappe.set_user(SUPERVISOR)  # nosemgrep: frappe-setuser -- test fixture
		self.assertTrue(api.hk_bulk_update(self.rooms[:2], "status", status="Clean")["ok"])
		self.assertEqual([self.status(r) for r in self.rooms], ["Clean", "Clean", "Dirty"])
		# a deep clean is planned work of its own; another room's task is not touched
		self.assertEqual(self.tasks(self.rooms[0]), {"Checkout Clean": "Done", "Deep Clean": "Pending"})
		self.assertEqual(self.tasks(self.rooms[1]), {"Stayover Clean": "Done"})
		self.assertEqual(self.tasks(self.rooms[2]), {"Checkout Clean": "Pending"})
		self.assertTrue(frappe.db.get_value("Housekeeping Task", clean, "completed_on"))

	def test_marking_a_room_dirty_or_out_of_order_keeps_its_task(self):
		self.task(self.rooms[0])
		frappe.db.set_value("Room", self.rooms[0], "housekeeping_status", "Clean")
		frappe.set_user(SUPERVISOR)  # nosemgrep: frappe-setuser -- test fixture
		for status in ("Dirty", "Out of Order"):
			api.set_housekeeping_status(self.rooms[0], status)
			self.assertEqual(self.tasks(self.rooms[0]), {"Checkout Clean": "Pending"})

	def test_an_attendant_finishes_the_task_itself_with_its_checklist(self):
		self.task(self.rooms[0])
		frappe.set_user(MAID)  # nosemgrep: frappe-setuser -- test fixture
		api.set_housekeeping_status(self.rooms[0], "Clean")
		self.assertEqual(self.tasks(self.rooms[0]), {"Checkout Clean": "Pending"})

	def test_one_clean_closes_the_older_one_left_open_for_the_room(self):
		# a guest was checked in before the room was cleaned, then left: two cleans
		from unittest.mock import patch
		old, last = self.task(self.rooms[0]), self.task(self.rooms[0])
		deep, other = self.task(self.rooms[0], "Deep Clean"), self.task(self.rooms[1])
		frappe.set_user(MAID)  # nosemgrep: frappe-setuser -- test fixture
		with patch("kamra.housekeeping.notify_room_ready") as told:
			api.hk_update_task(last, "Done")
		self.assertEqual(told.call_count, 1)  # the desk hears once
		status = lambda t: frappe.db.get_value("Housekeeping Task", t, "status")  # noqa: E731
		self.assertEqual([status(t) for t in (old, last, deep, other)], ["Done", "Done", "Pending", "Pending"])
		self.assertTrue(frappe.db.get_value("Housekeeping Task", old, "completed_on"))
		self.assertEqual(self.status(self.rooms[0]), "Clean")

	def test_where_every_clean_is_inspected(self):
		from kamra.turnover import ensure_default_profile
		profile = ensure_default_profile(PROP_A)
		frappe.db.set_value("Turnover Profile", profile, "requires_inspection", 1)
		frappe.clear_document_cache("Turnover Profile", profile)
		self.addCleanup(frappe.delete_doc, "Turnover Profile", profile, force=True)
		for room in self.rooms[:2]:
			self.task(room)
		frappe.set_user(SUPERVISOR)  # nosemgrep: frappe-setuser -- test fixture
		# Clean is not passed yet: the inspection is asked for, as after any clean
		api.set_housekeeping_status(self.rooms[0], "Clean")
		self.assertEqual(self.tasks(self.rooms[0]), {"Checkout Clean": "Done", "Inspection": "Pending"})
		# passing the room by hand leaves nothing open
		api.set_housekeeping_status(self.rooms[1], "Ready")
		self.assertEqual(self.status(self.rooms[1]), "Ready")
		self.assertEqual(self.tasks(self.rooms[1]), {"Checkout Clean": "Done", "Inspection": "Verified"})

	def test_bad_requests_are_refused_up_front(self):
		for kwargs in ({"rooms": [], "action": "status", "status": "Clean"},
		               {"rooms": self.rooms, "action": "delete"},
		               {"rooms": self.rooms, "action": "status"},
		               {"rooms": self.rooms, "action": "assign"}):
			with self.assertRaises(frappe.ValidationError):
				api.hk_bulk_update(**kwargs)
