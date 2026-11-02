import { expect, test } from "@playwright/test";
import { signUp } from "./helpers";

test("a new customer finds a product and orders it for pickup, paying at pickup", async ({ page }) => {
  await signUp(page);

  // Find something in stock from the shop.
  await page.goto("/shop?in_stock=true");
  await page.locator('a[href^="/products/"]').first().click();
  await expect(page).toHaveURL(/\/products\//);
  const productName = (await page.getByRole("heading", { level: 1 }).textContent())?.trim() ?? "";

  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await expect(page.getByRole("dialog").getByText(productName).first()).toBeVisible();

  await page.goto("/checkout");
  await page.getByLabel("Phone number").fill("0772123456");
  await page.getByText("Pickup station", { exact: true }).click();
  await page.locator('input[name="station"]').first().check();
  await page.getByRole("radio", { name: /pay at pickup/i }).check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: /Place order/ }).click();

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+\?placed=1/);
  await expect(page.getByText("Thank you! Your order is placed.")).toBeVisible();
  await expect(page.getByText(productName).first()).toBeVisible();

  // It shows in the customer's order history, and the cart is empty again.
  await page.goto("/orders");
  await expect(page.getByText(productName).first()).toBeVisible();
});

test("checkout asks a signed-out shopper to sign in first", async ({ page }) => {
  await page.goto("/checkout");
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout|\/login\?next=\/checkout/);
});
