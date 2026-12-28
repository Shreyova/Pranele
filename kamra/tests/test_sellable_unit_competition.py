# Copyright (c) 2026, HeyKoala and contributors
# For license information, please see license.txt
# Modified by Shreyova and contributors for Pranele PMS. See NOTICE.

"""Units that share a competition group (ADR-004): a booked room takes the
whole property off sale, and the whole property takes its rooms off sale."""

import unittest
from unittest.mock import patch

import frappe

from kamra.siu.availability import _unit_availability

NIGHT = "2026-09-01"
RESERVATION = "kamra.kamra.doctype.reservation.reservation"


class SellableUnitCompetitionTests(unittest.TestCase):
	def sellable(self, unit_kind, individual_booked=0, whole_booked=0):
		unit = {"name": "SIU-1", "unit_name": "Unit", "unit_kind": unit_kind,
		        "room_type": "Type", "competition_group": "G",
		        "rooms": [frappe._dict(name="R1", room_number="1", housekeeping_status="Clean")]}
		state = {"G": {NIGHT: {"individual_booked": individual_booked,
		                       "whole_booked": whole_booked, "individual_total": 5}}}
		with patch(f"{RESERVATION}.is_entire_place", return_value=unit_kind == "whole_property"):
			return _unit_availability(unit, [NIGHT], by_room={}, by_room_type={}, blocks={},
			                          group_state=state, include_reasons=False)["sellable"]

	def test_whole_property_free_when_nothing_booked(self):
		self.assertEqual(self.sellable("whole_property"), 1)

	def test_whole_property_blocked_by_any_individual(self):
		self.assertEqual(self.sellable("whole_property", individual_booked=1), 0)

	def test_whole_property_blocked_by_itself(self):
		self.assertEqual(self.sellable("whole_property", whole_booked=1), 0)

	def test_individual_blocked_when_estate_booked(self):
		self.assertEqual(self.sellable("individual", whole_booked=1), 0)

	def test_individual_free_when_estate_free(self):
		self.assertEqual(self.sellable("individual"), 1)

	def test_individual_free_when_another_room_is_booked(self):
		self.assertEqual(self.sellable("individual", individual_booked=1), 1)
