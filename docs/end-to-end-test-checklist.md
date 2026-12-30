# End-to-end test checklist

A hotel's day in the browser, from booking to night audit, as the staff who do the work. Run it before a release and note the result of each case.

These results are from 28 December 2026, on version 2.8.12 (commit 6febfc8). 39 of 42 cases passed. **UAT** is the shared test site and **Copy** is a local site with the demo data. An empty cell means the case was not run there. The housekeeping phone app (S4b, H1, H3) uses a phone screen in the desktop columns too.

## Booking and check-in

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| B1 | Take a booking for tonight; the saved price matches | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| B2 | Find the booking by guest name in All bookings and open it | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| B3 | Cancel a booking; the fee is shown first | Front Desk | Pass |  |  | Pass | Pass | Pass |
| A1 | Check a guest in with ID, room and signed card | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| A2 | Registration card opens ready to print | Front Desk | Pass |  |  | Pass | Pass | Pass |
| A3 | Undo a wrong check-in; the booking goes back to Arrivals | Front Desk | Pass |  |  | Pass | Pass | Pass |
| A4 | Take a walk-in who pays at the desk | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |

## During the stay

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S1 | Add a minibar charge to the bill, with the right GST | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| S2 | Take a wrong charge off the bill, with a reason | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| S3 | Take a part payment by UPI | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| S3b | The bill page asks for a UPI reference, as check-out does | Front Desk | Fail (#272) |  |  | Fail (#272) |  |  |
| S4 | Move the guest to another room; the old room turns Dirty | Front Desk | Pass | Pass |  | Pass | Pass | Pass |
| S5 | Extend the stay by a night; the total goes up | Front Desk | Pass |  |  | Pass | Pass | Pass |
| S6 | Log a guest request; it shows in the list and opens | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| S7 | Allowance asked for, approved and taken off the bill | Front Desk | Pass |  | Pass | Pass | Pass | Pass |

## Housekeeping

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S4b | A room the guest moved out of shows on the phone app | Housekeeping | Fail (#269) |  |  | Fail (#269) |  |  |
| H1 | Housekeeping cleans the room on the phone app | Housekeeping | Pass | Pass | Pass | Pass | Pass | Pass |
| H2 | Supervisor sees the room as ready on the Room board | Housekeeping Supervisor | Pass |  |  | Pass |  |  |
| H3 | Log a lost item on the phone app; front desk sees it | Housekeeping | Pass |  |  | Pass |  |  |

## Check-out

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| O1 | Guest leaves early, pays and checks out | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| O2 | The invoice opens with its number, GST lines and a zero balance | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |
| O3 | The room turns Dirty after check-out | Front Desk | Pass | Pass | Pass | Pass | Pass | Pass |

## Money and groups

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M1 | Close the till with cash missing; difference is saved | Front Desk | Pass |  |  | Pass |  |  |
| M2 | Finance finds the invoice in Past bills with the same total | Finance | Pass |  |  | Pass | Pass | Pass |
| M3 | Books check: bills and ledgers agree | Finance | Pass |  |  | Pass |  |  |
| M4 | Accounting export has the invoice | Finance | Pass |  |  | Pass |  |  |
| G1 | Book a group of two rooms | Front Desk | Pass | Pass | Pass | Pass | Pass |  |
| C1 | Bill a stay to a company with credit | Front Desk |  |  |  | Pass |  |  |

## Restaurant, laundry, events and rooms

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| L1 | Laundry goes on the guest's bill when delivered | Front Desk |  |  |  | Pass | Pass | Pass |
| F1 | Room-service order goes on the guest's bill | Front Desk |  |  |  | Pass | Pass | Pass |
| K1 | Take a room out of order; it goes off sale | Hotel Admin |  |  |  | Pass |  |  |
| V1 | Open an event enquiry; it shows in the events list | Hotel Admin |  |  |  | Pass |  |  |
| W1 | The bill fits the screen without sideways scrolling | Front Desk |  |  | Fail (#267) |  | Pass | Fail (#267) |

## Night audit and reports

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| N1 | The day cannot close while tills or departures are open | Night Auditor |  |  |  | Pass | Pass | Pass |
| N2 | Close the day; each guest is charged one night | Night Auditor |  |  |  | Pass |  |  |
| N3 | Audit pack opens for the closed day | Night Auditor |  |  |  | Pass |  |  |
| P1 | Manager flash and owner view open with figures | Hotel Admin |  |  |  | Pass | Pass | Pass |

## What each role may not do

| Case | Test | Role | UAT desktop | UAT tablet | UAT phone | Copy desktop | Copy tablet | Copy phone |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| R1 | Front desk cannot change room rates or approve an allowance | Front Desk | Pass |  |  | Pass |  |  |
| R2 | Housekeeping cannot see bills or check guests out | Housekeeping | Pass |  |  | Pass |  |  |
| R3 | Finance cannot check guests in or out | Finance | Pass |  |  | Pass |  |  |
| R4 | Hotel Admin cannot make an IT administrator | Hotel Admin | Pass |  |  | Pass |  |  |
| R5 | A signed-out visitor cannot read bookings | Signed out | Pass |  |  | Pass |  |  |

## Problems found

| Issue | Problem |
| --- | --- |
| [#266](https://github.com/Shreyova/Pranele/issues/266) | Changing a stay's dates: nights already booked change price too (waiting for a decision) |
| [#267](https://github.com/Shreyova/Pranele/issues/267) | Bill page: too wide for a phone |
| [#268](https://github.com/Shreyova/Pranele/issues/268) | Popups open under the page header |
| [#269](https://github.com/Shreyova/Pranele/issues/269) | Room move: housekeeping is not told to clean the old room |
| [#270](https://github.com/Shreyova/Pranele/issues/270) | Check-in: an occupied room is shown as "ready now" |
| [#271](https://github.com/Shreyova/Pranele/issues/271) | Check-in for two adults: the main guest's ID is hard to find |
| [#272](https://github.com/Shreyova/Pranele/issues/272) | Bill page: a UPI or card payment is accepted without its reference |
| [#273](https://github.com/Shreyova/Pranele/issues/273) | Daily close: unpaid departures are called "zero-balance" |
| [#274](https://github.com/Shreyova/Pranele/issues/274) | Check-out: the text about leaving early does not match the charge |
| [#275](https://github.com/Shreyova/Pranele/issues/275) | Check-out: the old balance shows for a moment after payment |
| [#276](https://github.com/Shreyova/Pranele/issues/276) | Opening several tabs right after sign-in can show an error page |
| [#277](https://github.com/Shreyova/Pranele/issues/277) | Small display issues: dates, names and cut-off titles |

## Online payments

Run on UAT desktop on 30 December 2026, on version 2.8.16, with a Razorpay account in Test Mode and the PMS's own Test mode off.

| Case | Test | Role | UAT desktop |
| --- | --- | --- | --- |
| P1 | Send a Razorpay link for a booking deposit; Razorpay texts it to the guest | Staff test account | Pass |
| P2 | Pay the link; the booking and the bill show the money once, by themselves | Guest | Pass |
| P3 | A failed attempt on the same link adds nothing to the bill | Guest | Pass |

`kamra/tests/test_razorpay_payments.py` repeats these on every pull request with a stand-in for Razorpay.

## Not tested

- WhatsApp, email and booking sites: each needs a test account.
- Online payments beyond the deposit below: refunds, and a final bill paid by link.
- The night audit on UAT: it closes the day for the whole hotel.
- An event after the enquiry: quote, function day and final bill.
- Real phones and tablets: the browser was set to 390 × 844 and 820 × 1180.

## Automatic tests

The click-through tests in [frontend/e2e](../frontend/e2e/README.md) run check-in, check-out and payments on every pull request. The other cases are run by hand or by script.
