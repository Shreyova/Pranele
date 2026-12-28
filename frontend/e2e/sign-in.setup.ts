import { expect, test } from "@playwright/test"
import { HOTEL, PASSWORD, USER } from "./desk"

test("front desk signs in", async ({ page }) => {
  await page.goto("/pranele/login")
  await page.getByLabel("Email or username").fill(USER)
  await page.locator("input[type=password]").fill(PASSWORD)
  await page.getByRole("button", { name: "Sign in", exact: true }).click()
  await expect(page.getByText("Arrivals", { exact: true })).toBeVisible()
  // the hotel picked in the switcher is kept in the browser
  await page.evaluate((hotel) => localStorage.setItem("kamra_property", hotel), HOTEL)
  await page.context().storageState({ path: "e2e/.auth/desk.json" })
})
