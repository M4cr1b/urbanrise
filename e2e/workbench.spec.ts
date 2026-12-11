import { test, expect } from "@playwright/test";

/**
 * Workbench search behaviour.
 */

test.describe("search", () => {
  test("filters narrow the result set", async ({ page }) => {
    await page.goto("/search");

    const count = page.locator("main").getByText(/properties$|property$/).first();
    const initial = await count.textContent();

    // Unregistered title is the risk filter a valuer reaches for.
    await page.getByRole("button", { name: "Unregistered", exact: true }).click();
    await page.waitForTimeout(200);

    const filtered = await count.textContent();
    expect(filtered).not.toBe(initial);

    // Only unregistered-title stock survives, and it is flagged as such in the
    // results rather than being presented as equivalent evidence.
    const results = page.locator("main ul > li");
    await expect(results).toHaveCount(1);
    await expect(results.first().getByText("Unregistered")).toBeVisible();
  });
});
