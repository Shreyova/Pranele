# Copyright (c) 2026, HeyKoala and contributors
# For license information, please see license.txt
# Modified by Shreyova and contributors for Pranele PMS. See NOTICE.

"""When a stay counts as having met the hotel's security deposit policy."""

import unittest
from unittest.mock import patch

import frappe

from kamra.deposit import deposit_satisfied


class DepositSatisfiedTests(unittest.TestCase):
	def satisfied(self, policy, status=None, collected=0, required=None):
		row = frappe._dict(status=status, collected_amount=collected,
		                   required_amount=policy if required is None else required) if status else None
		with patch("kamra.deposit._policy_amount", return_value=policy), \
		     patch("kamra.deposit._has_doctype", return_value=True), \
		     patch("kamra.ledger.calc_digits", return_value=2), \
		     patch.object(frappe.db, "get_value",
		                  side_effect=lambda dt, *a, **k: row if dt == "Security Deposit" else "Hotel"):
			return deposit_satisfied("RES-1")

	def test_no_deposit_required(self):
		self.assertTrue(self.satisfied(0))

	def test_required_with_no_deposit_record(self):
		self.assertFalse(self.satisfied(5000))

	def test_required_uncollected(self):
		self.assertFalse(self.satisfied(5000, "Required"))

	def test_waived(self):
		self.assertTrue(self.satisfied(5000, "Waived"))

	def test_fully_collected(self):
		self.assertTrue(self.satisfied(5000, "Collected", 5000))

	def test_the_stays_own_amount_counts_not_todays_policy(self):
		self.assertTrue(self.satisfied(8000, "Collected", 5000, required=5000))
