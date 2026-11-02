import { defineConfig, devices } from "@playwright/test";

// Runs against the production build started by `make e2e` (or CI) on its own port and database.
export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:8090",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // Most shoppers are on phones: run the checkout there too.
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /checkout/ },
  ],
});
