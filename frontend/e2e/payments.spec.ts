import { expect, test } from "@playwright/test"
import { api, arrival, departure, openFromToday, openTill, savedBill, savedStay } from "./desk"

test.beforeEach(({ page }) => openTill(page))

test("a card payment on the bill needs the card type, and is not asked for again at check-out", async ({ page }) => {
  const stay = await departure(page)
  const { name } = await savedBill(page, stay.name)
  await page.goto(`/pranele/billing/${name}`)
  const mode = page.getByRole("combobox").filter({ has: page.getByRole("option", { name: "Payment Link" }) })
  await mode.selectOption("Card")
  await page.getByPlaceholder("₹", { exact: true }).last().fill("1200")
  const record = page.getByRole("button", { name: "Record", exact: true })
  await expect(record).toBeDisabled()
  await page.getByLabel("Card type").selectOption("Visa")
  await page.getByLabel("Last 4 digits of the card (optional)").fill("4417")
  await expect(record).toBeDisabled()
  await page.getByPlaceholder("Reference (required)").fill("Slip 88")
  await record.click()
  await expect(page.getByText("Paid: ₹1,200.00")).toBeVisible()

  const bill = await savedBill(page, stay.name)
  expect(bill.payments).toHaveLength(1)
  expect(bill.payments[0]).toMatchObject({ mode: "Card", amount: 1200 })
  expect(bill.payments[0].reference).toContain("Slip 88")

  const popup = await openFromToday(page, stay, "Check out")
  await expect(popup.getByLabel("Amount")).toHaveValue("3000")
})

test("a UPI payment on the bill needs its reference, and cash does not", async ({ page }) => {
  const stay = await departure(page)
  const { name } = await savedBill(page, stay.name)
  await page.goto(`/pranele/billing/${name}`)
  const mode = page.getByRole("combobox").filter({ has: page.getByRole("option", { name: "Payment Link" }) })
  await page.getByPlaceholder("₹", { exact: true }).last().fill("500")
  const record = page.getByRole("button", { name: "Record", exact: true })
  await mode.selectOption("Cash")
  await expect(record).toBeEnabled()
  await mode.selectOption("UPI")
  await expect(record).toBeDisabled()
  await page.getByPlaceholder("Reference (required)").fill("UPI 4417")
  await record.click()
  await expect(page.getByText("Paid: ₹500.00")).toBeVisible()
  expect((await savedBill(page, stay.name)).payments[0]).toMatchObject({ mode: "UPI", amount: 500 })
})

test("the bill fits a phone, and a charge can be voided there", async ({ page }) => {
  const stay = await departure(page)
  const { name } = await savedBill(page, stay.name)
  await api(page, "kamra.api.add_folio_charge", { folio: name, charge_type: "Minibar", description: "Water and chips", amount: 200 })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/pranele/billing/${name}`)
  const undo = page.getByRole("button", { name: "Void this charge" }).filter({ visible: true }).last()
  await undo.click()
  const reason = page.getByPlaceholder("Reason (required - goes on the record)").filter({ visible: true })
  await reason.fill("Wrong room")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole("button", { name: "Confirm void" }).filter({ visible: true }).click()
  await expect(page.getByText("Voided").first()).toBeVisible()
})

test("a guest who paid too much gets the rest back before leaving", async ({ page }) => {
  const stay = await departure(page)
  const { name } = await savedBill(page, stay.name)
  await page.goto(`/pranele/billing/${name}`)
  await page.getByPlaceholder("₹", { exact: true }).last().fill("5000")
  await page.getByRole("button", { name: "Record", exact: true }).click()
  await expect(page.getByText("Paid: ₹5,000.00")).toBeVisible()

  const popup = await openFromToday(page, stay, "Check out")
  const checkOut = popup.getByRole("button", { name: "Check out", exact: true })
  await expect(popup.getByTestId("disabled-reason")).toHaveText("Refund ₹800.00 to check out.")
  await popup.getByRole("button", { name: "Refund ₹800.00" }).click()
  await checkOut.click()
  await expect(popup.getByText(`${stay.guest_name} is checked out.`)).toBeVisible()

  expect((await savedStay(page, stay.name)).status).toBe("Checked Out")
  const bill = await savedBill(page, stay.name)
  expect(bill.payments.map((p) => [p.payment_kind, p.amount])).toEqual([["Payment", 5000], ["Refund", -800]])
})

test("an advance taken before arrival comes off what is due at check-in", async ({ page }) => {
  const stay = await arrival(page, "Divya")
  await page.goto("/pranele/")
  // the row in Arrivals, not the one under Needs you now
  await page.getByRole("listitem").filter({ has: page.getByRole("button", { name: "Check in", exact: true }) })
    .getByText(stay.guest_name, { exact: true }).click()
  await page.getByRole("button", { name: "Take payment" }).click()
  await page.getByRole("button", { name: "Record payment" }).click()
  await page.getByLabel("Amount").fill("2000")
  await page.getByRole("radio", { name: "Cash" }).click()
  await page.getByRole("button", { name: "Record ₹2,000.00" }).click()
  await expect(page.getByText("Part paid")).toBeVisible()

  const popup = await openFromToday(page, stay, "Check in")
  await expect(popup.getByRole("button", { name: /^Payment/ })).toContainText("₹2,200.00 due")
})
