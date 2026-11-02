import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { signUp } from "./helpers";

// WCAG 2.1 A and AA. Serious and critical problems fail the build; others are listed in the report.
async function audit(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const blocking = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const summary = blocking.map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("\n  ")}`);
  expect(summary, summary.join("\n")).toEqual([]);
}

const PUBLIC_PAGES = ["/", "/shop", "/shop?q=phone", "/flash-sales", "/login", "/register", "/cart", "/contact", "/about"];

for (const path of PUBLIC_PAGES) {
  test(`${path} has no serious accessibility problems`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await audit(page);
  });
}

test("a product page has no serious accessibility problems", async ({ page }) => {
  await page.goto("/shop");
  await page.locator('a[href^="/products/"]').first().click();
  await page.waitForLoadState("networkidle");
  await audit(page);
});

test("checkout and account pages have no serious accessibility problems", async ({ page }) => {
  await signUp(page);
  for (const path of ["/checkout", "/account", "/account/two-step", "/orders"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await audit(page);
  }
});
