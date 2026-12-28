# Copyright (c) 2026, HeyKoala and contributors
# For license information, please see license.txt
# Modified by Shreyova and contributors for Pranele PMS. See NOTICE.

"""Hosting Enquiry retention rules (issue #93)."""

import unittest

from kamra.hosting_enquiry_retention import (
	DEFAULT_RETENTION_MONTHS,
	KEEP_STATUSES,
)


class HostingEnquiryRetentionTests(unittest.TestCase):
	def test_default_retention_is_24_months(self):
		assert DEFAULT_RETENTION_MONTHS == 24

	def test_won_leads_are_kept(self):
		assert "Won" in KEEP_STATUSES
		assert "New" not in KEEP_STATUSES
		assert "Lost" not in KEEP_STATUSES
		assert "Contacted" not in KEEP_STATUSES
