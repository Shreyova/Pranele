import { expect, test } from "@playwright/test"
import { arrival, departure, openFromToday, openTill, savedBill, savedStay } from "./desk"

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
  await page.getByPlaceholder("Reference (optional)").fill("Slip 88")
  await record.click()
  await expect(page.getByText("Paid: ₹1,200.00")).toBeVisible()

  const bill = await savedBill(page, stay.name)
  expect(bill.payments).toHaveLength(1)
  expect(bill.payments[0]).toMatchObject({ mode: "Card", amount: 1200 })
  expect(bill.payments[0].reference).toContain("Slip 88")

  const popup = await openFromToday(page, stay, "Check out")
  await expect(popup.getByLabel("Amount")).toHaveValue("3000")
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
