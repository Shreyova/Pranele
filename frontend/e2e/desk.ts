// What the click-through tests share: the hotel that
// kamra/scripts/seed_click_tests.py builds, and the server calls that set a
// test up or read back what was saved. The clicking itself stays in the tests.
import { expect, type Locator, type Page } from "@playwright/test"

export const HOTEL = "Click Test Hotel"
export const USER = "click.desk@test.local"
export const PASSWORD = "ClickDesk1!"

/** One night in a Standard room, before and with 5% GST. */
export const NIGHT = 4000
export const NIGHT_WITH_TAX = 4200

export interface Stay {
  name: string
  guest_name: string
}

/** Call the server as the signed-in user. */
export async function api<T>(page: Page, method: string, data: Record<string, unknown> = {}): Promise<T> {
  // the app's own page carries the token that a POST needs
  const html = await (await page.request.get("/pranele/")).text()
  const token = /csrf_token = "([^"]+)"/.exec(html)?.[1] ?? ""
  const res = await page.request.post(`/api/method/${method}`, {
    data, headers: { "X-Frappe-CSRF-Token": token },
  })
  const body = await res.text()
  expect(res.ok(), `${method}: ${body.slice(0, 600)}`).toBeTruthy()
  return JSON.parse(body).message as T
}

const list = <T>(page: Page, doctype: string, fields: string[], filters: Record<string, unknown>, limit = 20) =>
  api<T[]>(page, "frappe.client.get_list", {
    doctype, fields, filters, limit_page_length: limit, order_by: "creation asc",
  })

/** The hotel's date, `days` from today. */
export async function day(page: Page, days = 0): Promise<string> {
  const { business_date } = await api<{ business_date: string }>(page, "kamra.cashier.my_till", { property: HOTEL })
  const d = new Date(`${business_date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** A booking that arrives today, with no room yet. */
export async function arrival(page: Page, guest: string, nights = 1, adults = 1): Promise<Stay> {
  // a name of its own, so a second try is not mistaken for the first
  const guest_name = `${guest} ${Date.now().toString(36)}`
  const { reservation } = await api<{ reservation: string }>(page, "kamra.api.create_booking", {
    property: HOTEL, room_type: `${HOTEL}-STD`, guest_name, phone: "+919810011021", adults,
    check_in_date: await day(page), check_out_date: await day(page, nights), source: "Phone", assign_room: 0,
  })
  return { name: reservation, guest_name }
}

/** A guest who came yesterday and leaves today, with one night to pay and
 *  nothing paid yet. The seed script makes a row of them. */
export async function departure(page: Page): Promise<Stay> {
  const stays = await list<Stay>(page, "Reservation", ["name", "guest_name"], {
    property: HOTEL, status: "Checked In", check_out_date: await day(page), guest_name: ["like", "Leaving Guest%"],
  })
  for (const stay of stays) {
    if (!(await savedBill(page, stay.name)).payments.length) return stay
  }
  throw new Error("No departing guest left: run kamra.scripts.seed_click_tests again")
}

export async function openTill(page: Page) {
  await api(page, "kamra.cashier.open_session", { property: HOTEL, opening_float: 0 })
}

export async function closeTill(page: Page) {
  const till = await api<{ session: string | null }>(page, "kamra.cashier.my_till", { property: HOTEL })
  if (till.session) await api(page, "kamra.cashier.close_session", { session: till.session, counted_cash: 0 })
}

export async function savedStay(page: Page, name: string) {
  const [stay] = await list<{ status: string; room: string | null }>(page, "Reservation", ["status", "room"], { name })
  return stay
}

export interface Bill {
  name: string
  status: string
  invoice_number: string | null
  grand_total: number
  payments_total: number
  payments: { mode: string; amount: number; payment_kind: string; reference: string | null }[]
}

/** The guest's own bill, as the server holds it. */
export const savedBill = (page: Page, stay: string) => api<Bill>(page, "kamra.api.get_folio", { reservation: stay })

/** Check-out from the side panel of All bookings, for a guest on any dates. */
export async function openFromPanel(page: Page, stay: Stay): Promise<Locator> {
  await page.goto(`/pranele/reservations?open=${stay.name}`)
  await page.getByLabel("Details and agent").getByRole("button", { name: "Check out", exact: true }).click()
  const popup = page.getByRole("dialog")
  await expect(popup.getByRole("heading", { name: `Check out ${stay.guest_name}` })).toBeVisible()
  return popup
}

/** Today's Arrivals or Departures row of this guest, and its button. */
export async function openFromToday(page: Page, stay: Stay, button: "Check in" | "Check out"): Promise<Locator> {
  await page.goto("/pranele/")
  await page.getByRole("listitem").filter({ hasText: stay.guest_name })
    .getByRole("button", { name: button, exact: true }).click()
  const popup = page.getByRole("dialog")
  await expect(popup.getByRole("heading", { name: `${button} ${stay.guest_name}` })).toBeVisible()
  return popup
}
