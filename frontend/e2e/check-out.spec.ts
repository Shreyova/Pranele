import { expect, test } from "@playwright/test"
import { NIGHT_WITH_TAX, api, closeTill, departure, openFromToday, openTill, savedBill, savedStay } from "./desk"

test("a guest pays the bill and is checked out in one press", async ({ page }) => {
  await openTill(page)
  const stay = await departure(page)
  const { room } = await savedStay(page, stay.name)
  const popup = await openFromToday(page, stay, "Check out")
  const checkOut = popup.getByRole("button", { name: "Check out", exact: true })

  // too little money, no check-out
  await popup.getByRole("radio", { name: "Cash" }).click()
  await popup.getByLabel("Amount").fill("4000")
  await expect(popup.getByText("The lines do not cover the balance yet.")).toBeVisible()
  await expect(checkOut).toBeDisabled()

  await popup.getByLabel("Amount").fill(String(NIGHT_WITH_TAX))
  await checkOut.click()
  await expect(popup.getByText(`${stay.guest_name} is checked out.`)).toBeVisible()
  await expect(popup.getByRole("link", { name: "View or print" })).toBeVisible()
  await popup.getByRole("button", { name: "Finish" }).click()
  await expect(popup).toBeHidden()

  expect((await savedStay(page, stay.name)).status).toBe("Checked Out")
  const bill = await savedBill(page, stay.name)
  expect(bill).toMatchObject({ status: "Closed", grand_total: NIGHT_WITH_TAX, payments_total: NIGHT_WITH_TAX })
  expect(bill.invoice_number).toBeTruthy()
  const left = await api<{ housekeeping_status: string }>(page, "frappe.client.get_value", {
    doctype: "Room", filters: { name: room }, fieldname: "housekeeping_status",
  })
  expect(left.housekeeping_status).toBe("Dirty")
})

test("a minibar charge is added and the bill is split over cash and UPI", async ({ page }) => {
  await openTill(page)
  const stay = await departure(page)
  const popup = await openFromToday(page, stay, "Check out")

  await popup.getByRole("button", { name: "Minibar" }).click()
  await popup.getByLabel("Amount (before tax)").fill("400")
  await popup.getByRole("button", { name: "Add to the bill" }).click()
  await expect(popup.getByLabel("Amount", { exact: true })).toHaveValue("4620") // 400 + 5% GST more

  await popup.getByRole("radio", { name: "Cash" }).click()
  await popup.getByLabel("Amount", { exact: true }).fill("620")
  await popup.getByRole("button", { name: "+ Add another payment mode" }).click()
  await expect(popup.getByLabel("Amount", { exact: true }).nth(1)).toHaveValue("4000")
  await popup.getByLabel("Payment mode").nth(1).selectOption("UPI")

  // UPI needs its reference
  const checkOut = popup.getByRole("button", { name: "Check out", exact: true })
  await expect(checkOut).toBeDisabled()
  await popup.getByLabel("Reference (required)").fill("UPI 61822")
  await checkOut.click()
  await expect(popup.getByText(`${stay.guest_name} is checked out.`)).toBeVisible()

  const bill = await savedBill(page, stay.name)
  expect(bill.grand_total).toBe(4620)
  expect(bill.payments.map((p) => [p.mode, p.amount, p.reference || null]))
    .toEqual([["Cash", 620, null], ["UPI", 4000, "UPI 61822"]])
})

test("check-out waits until the till is open", async ({ page }) => {
  await closeTill(page)
  const stay = await departure(page)
  const popup = await openFromToday(page, stay, "Check out")
  await popup.getByRole("radio", { name: "Cash" }).click()
  const checkOut = popup.getByRole("button", { name: "Check out", exact: true })
  await expect(popup.getByTestId("disabled-reason")).toHaveText("Open your till above, then collect or refund.")
  await expect(checkOut).toBeDisabled()

  await popup.getByRole("button", { name: "Open my till" }).click()
  await expect(checkOut).toBeEnabled()
  await popup.getByRole("button", { name: "Cancel" }).click()
  expect((await savedStay(page, stay.name)).status).toBe("Checked In")
})
