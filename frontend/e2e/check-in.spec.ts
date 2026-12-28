import { expect, test } from "@playwright/test"
import { NIGHT_WITH_TAX, api, arrival, closeTill, openFromToday, openTill, savedBill, savedStay } from "./desk"

test("a guest is checked in with an ID, a room and a signed card, and pays later", async ({ page }) => {
  const stay = await arrival(page, "Asha")
  const popup = await openFromToday(page, stay, "Check in")

  // no room, no check-in
  await expect(popup.getByTestId("disabled-reason")).toHaveText("Assign a room before check-in.")
  await expect(popup.getByRole("button", { name: "Check in", exact: true })).toBeDisabled()

  const room = popup.getByRole("group", { name: "Room" }).getByRole("button").first()
  const number = (await room.innerText()).split("\n")[0]
  await room.click()
  await expect(popup.getByTestId("disabled-reason")).toContainText("Still to do")

  await popup.getByRole("button", { name: "ID details" }).click()
  await popup.getByLabel("ID type").selectOption("Driving License")
  await popup.getByLabel("ID number").fill("KA0120110012345")
  await popup.getByRole("button", { name: /^More Still to do/ }).click()
  await popup.getByLabel("The guest signed the printed card").check()
  await popup.getByRole("button", { name: `Check in to ${number}` }).click()

  await expect(page.getByText(`${stay.guest_name} checked in to ${number}`)).toBeVisible()
  await expect(popup).toBeHidden()
  await page.goto("/pranele/in-house?tab=in-house")
  await expect(page.getByRole("row").filter({ hasText: stay.guest_name })).toContainText(number)

  const saved = await savedStay(page, stay.name)
  expect(saved.status).toBe("Checked In")
  expect(saved.room).toContain(number)
  expect((await savedBill(page, stay.name)).payments).toHaveLength(0)
})

test("the desk opens its till and takes the full payment while checking in", async ({ page }) => {
  await closeTill(page)
  const stay = await arrival(page, "Bala")
  const popup = await openFromToday(page, stay, "Check in")
  await popup.getByRole("group", { name: "Room" }).getByRole("button").first().click()
  await popup.getByRole("radio", { name: "Cash" }).click()

  // the folded deposit step has a till card of its own
  const till = popup.getByTestId("till-card").filter({ visible: true })
  await expect(till).toContainText("Your till is closed")
  await till.getByLabel("Opening float").fill("500")
  await till.getByRole("button", { name: "Open my till" }).click()
  await expect(till).toBeHidden()

  await expect(popup.getByLabel("Amount")).toHaveValue(String(NIGHT_WITH_TAX))
  await popup.getByRole("button", { name: "Check in, finish later" }).click()
  await expect(page.getByText(`${stay.guest_name} checked in to`)).toBeVisible()

  expect((await savedStay(page, stay.name)).status).toBe("Checked In")
  const bill = await savedBill(page, stay.name)
  expect(bill.payments.map((p) => [p.mode, p.amount])).toEqual([["Cash", NIGHT_WITH_TAX]])
})

test("closing the check-in popup leaves the guest as an arrival", async ({ page }) => {
  const stay = await arrival(page, "Chitra")
  const popup = await openFromToday(page, stay, "Check in")
  await popup.getByRole("group", { name: "Room" }).getByRole("button").first().click()
  page.once("dialog", (d) => void d.accept()) // "Discard changes?"
  await popup.getByRole("button", { name: "Cancel" }).click()
  await expect(popup).toBeHidden()

  await expect(page.getByRole("listitem").filter({ hasText: stay.guest_name })
    .getByRole("button", { name: "Check in", exact: true })).toBeVisible()
  expect(await savedStay(page, stay.name)).toMatchObject({ status: "Confirmed", room: null })
})

test("a walk-in is booked, pays and is checked in", async ({ page }) => {
  await openTill(page)
  const guest = `Walkin ${Date.now().toString(36)}`
  await page.goto("/pranele/")
  await page.getByRole("button", { name: "Walk-in", exact: true }).click()
  const form = page.getByRole("dialog", { name: "Walk-in" })
  await form.getByLabel("Guest name").fill(guest)
  await form.getByRole("textbox", { name: "Phone" }).fill("9810011031")
  await form.getByRole("button", { name: "Collect ₹4,200.00 and continue to check-in" }).click()

  const popup = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: `Check in ${guest}` }) })
  await expect(popup.getByRole("button", { name: /^Payment/ })).toContainText("Paid")
  await popup.getByRole("button", { name: "Check in, finish later" }).click()
  await expect(page.getByText(`${guest} checked in to`)).toBeVisible()

  const [saved] = await api<{ name: string; status: string }[]>(page, "frappe.client.get_list", {
    doctype: "Reservation", fields: ["name", "status"], filters: { guest_name: guest },
  })
  expect(saved.status).toBe("Checked In")
  expect((await savedBill(page, saved.name)).payments_total).toBe(NIGHT_WITH_TAX)
})

test("a phone number typed before the hotel's details load gets the hotel's calling code", async ({ page }) => {
  let load = () => {}
  const typed = new Promise<void>((resolve) => { load = resolve })
  await page.route("**/kamra.api.booking_options*", async (route) => {
    await typed
    await route.continue()
  })
  await page.goto("/pranele/")
  await page.getByRole("button", { name: "Walk-in", exact: true }).click()
  const form = page.getByRole("dialog", { name: "Walk-in" })
  const phone = form.getByRole("textbox", { name: "Phone" })
  await phone.pressSequentially("9810011031")
  load()
  await expect(form.getByLabel("Country calling code").locator("option:checked")).toHaveText("+91")
  await expect(phone).toHaveValue("9810011031")
  await expect(form.getByText("Check the phone number and calling code.")).toBeHidden()
})

test("two adults: the form says where the IDs go and that they must be saved", async ({ page }) => {
  const stay = await arrival(page, "Divya", 1, 2)
  const popup = await openFromToday(page, stay, "Check in")
  await popup.getByRole("group", { name: "Room" }).getByRole("button").first().click()
  await popup.getByRole("button", { name: "All guests' IDs" }).click()
  await popup.getByPlaceholder("ID number").fill("KA0120110099999")
  await expect(popup.getByTestId("disabled-reason")).toContainText("Press Save guests")
})
