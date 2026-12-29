# Copyright (c) 2026, Shreyova and contributors
# For license information, please see license.txt

from frappe.model.document import Document


class AIUsage(Document):
	"""Tokens used on the platform's AI key in one month (kamra.plan_limits)."""
