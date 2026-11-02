import { expect, test } from "@playwright/test";

test.describe("Split button", () => {
  test.describe("menu", () => {
    test("Escape after a mouse click: closes", async ({ page }) => {
      await page.goto("/split-button");

      const menu = page.getByRole("menu");

      await page.locator("cube-split-button").first().getByRole("button").last().click();
      await expect(menu).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
    });
  });
});
