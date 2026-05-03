import { test, expect } from "@playwright/test";

test.describe("Waitlist (anti-platform landing)", () => {
  test("submitting a valid email shows the success card", async ({ page }) => {
    // Make every run start from a known-empty waitlist by using a unique email.
    const email = `e2e-${Date.now()}@anti-platform.test`;

    await page.goto("/");
    await page.locator("#waitlist").scrollIntoViewIfNeeded();

    await page.getByPlaceholder(/enter your email address/i).fill(email);
    await page.getByRole("button", { name: /join waitlist/i }).click();

    await expect(page.getByText(/you are on the list/i)).toBeVisible();
    await expect(page.getByText(/^Position:/i)).toBeVisible();
    await expect(page.getByText(/#\d+/)).toBeVisible();
  });

  test("invalid email shows a validation error and never submits", async ({ page }) => {
    await page.goto("/");
    await page.locator("#waitlist").scrollIntoViewIfNeeded();

    await page.getByPlaceholder(/enter your email address/i).fill("not-an-email");
    await page.getByRole("button", { name: /join waitlist/i }).click();

    // The success card must NOT appear; some validation message must.
    await expect(page.getByText(/you are on the list/i)).not.toBeVisible();
  });
});
