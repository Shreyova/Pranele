import { defineConfig, devices } from "@playwright/test"

// Click-through tests: a real browser on a running site, as front desk staff.
// How to run them: e2e/README.md.
export default defineConfig({
  testDir: "./e2e",
  // the tests share one hotel and one till
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"], ["html", { open: "never" }]] : "list",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:8000",
    // the Chrome that is installed, so there is no browser to download
    channel: "chrome",
    actionTimeout: 15_000,
    screenshot: "only-on-failure",
    trace: "on-first-retry",
  },
  projects: [
    { name: "sign in", testMatch: /sign-in\.setup\.ts/ },
    {
      name: "chrome",
      testMatch: /\.spec\.ts/,
      dependencies: ["sign in"],
      use: { ...devices["Desktop Chrome"], channel: "chrome", storageState: "e2e/.auth/desk.json" },
    },
  ],
})
