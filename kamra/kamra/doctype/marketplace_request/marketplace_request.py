# Modified by Shreyova and contributors for Pranele PMS. See NOTICE.
# Copyright (c) 2026, HeyKoala and contributors
# For license information, please see license.txt

from frappe.model.document import Document


class MarketplaceRequest(Document):
	"""A Marketplace request, vote or enquiry, queued for the Kamra hub.
	Not called "Integration Request" as upstream does: Frappe has a DocType of
	that name, which the payments app writes to for every online payment.
	See kamra.marketplace (request_integration, sync_requests)."""

	pass
