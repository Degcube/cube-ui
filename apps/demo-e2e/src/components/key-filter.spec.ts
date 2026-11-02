import { expect, test } from "@playwright/test";

test.describe("Key filter", () => {
  test.describe("typing", () => {
    test("blocked character: drops it", async ({ page }) => {
      await page.goto("/key-filter");

      const field = page.getByPlaceholder(/^pint/);

      await field.click();
      await page.keyboard.type("12a-3");
      await expect(field).toHaveValue("123");
    });
  });
});
