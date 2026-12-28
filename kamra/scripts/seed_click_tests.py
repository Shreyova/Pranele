"""A small hotel for the click-through tests in frontend/e2e.

Run before the tests, every time:
    bench --site test.localhost execute kamra.scripts.seed_click_tests.execute

It wipes and rebuilds its own hotel, so the tests always start from the same
place, and touches nothing else on the site. It only runs where tests are
allowed (allow_tests in site_config.json), because it adds a user whose
password is written here.
"""

import frappe
from frappe.utils import add_days, nowdate
from frappe.utils.password import update_password

HOTEL = "Click Test Hotel"
USER = "click.desk@test.local"
PASSWORD = "ClickDesk1!"
RATE = 4000
# guests who came yesterday and leave today; each check-out test uses one up
DEPARTURES = 12


def execute():
	if not frappe.conf.allow_tests:
		raise RuntimeError("Only for a test site: bench --site <site> set-config allow_tests true")
	_wipe_hotel()
	_hotel()
	_user()
	frappe.db.commit()  # nosemgrep: frappe-manual-commit -- seed script runs outside the request cycle
	print(f"{HOTEL} is ready for the click-through tests.")


def _wipe_hotel():
	"""Every record of this hotel, and their child rows."""
	for doctype in frappe.get_all("DocField", filters={"fieldname": "property", "fieldtype": "Link",
			"options": "Property"}, pluck="parent", distinct=True):
		meta = frappe.get_meta(doctype)
		if meta.istable or meta.issingle:
			continue
		names = frappe.get_all(doctype, filters={"property": HOTEL}, pluck="name")
		if not names:
			continue
		for table in meta.get_table_fields():
			frappe.db.delete(table.options, {"parenttype": doctype, "parent": ("in", names)})
		frappe.db.delete(doctype, {"name": ("in", names)})
	frappe.db.delete("Property", {"name": HOTEL})
	frappe.clear_cache()


def _hotel():
	frappe.get_doc({
		"doctype": "Property", "property_name": HOTEL, "city": "Bengaluru", "state": "Karnataka",
		"country": "India",
	}).insert(ignore_permissions=True)
	room_type = frappe.get_doc({
		"doctype": "Room Type", "property": HOTEL, "room_type_code": "STD",
		"room_type_name": "Standard", "base_price": RATE, "base_occupancy": 2,
		"adults_capacity": 2, "children_capacity": 1, "tax_percent": 5,
	}).insert(ignore_permissions=True).name

	def room(number):
		return frappe.get_doc({
			"doctype": "Room", "property": HOTEL, "room_number": str(number),
			"room_type": room_type, "floor": str(number)[0],
		}).insert(ignore_permissions=True).name

	for number in range(101, 125):
		room(number)
	for i in range(1, DEPARTURES + 1):
		guest = frappe.get_doc({
			"doctype": "Guest", "first_name": "Leaving", "last_name": f"Guest {i:02}",
		}).insert(ignore_permissions=True)
		stay = frappe.get_doc({
			"doctype": "Reservation", "property": HOTEL, "guest": guest.name,
			"room_type": room_type, "room": room(200 + i), "status": "Confirmed", "source": "Phone",
			"check_in_date": add_days(nowdate(), -1), "check_out_date": nowdate(), "adults": 2,
		})
		stay.flags.allow_past_check_in = True
		stay.insert(ignore_permissions=True)
		stay.status = "Checked In"
		stay.save(ignore_permissions=True)


def _user():
	if not frappe.db.exists("User", USER):
		frappe.get_doc({
			"doctype": "User", "email": USER, "first_name": "Click", "last_name": "Desk",
			"user_type": "System User", "send_welcome_email": 0, "roles": [{"role": "Front Desk"}],
		}).insert(ignore_permissions=True)
	update_password(USER, PASSWORD)
	scope = {"user": USER, "allow": "Property", "for_value": HOTEL}
	if not frappe.db.exists("User Permission", scope):
		frappe.get_doc({"doctype": "User Permission", **scope}).insert(ignore_permissions=True)
