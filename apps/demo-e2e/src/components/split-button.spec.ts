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

    test("click on an entry with nested items: opens them and keeps them open", async ({ page }) => {
      await page.goto("/split-button");

      const menu = page.getByRole("menu");

      await page.locator("cube-split-button").filter({ hasText: "End-aligned menu" }).first().getByRole("button").last().click();
      await menu.getByRole("menuitem", { name: "Export" }).click();

      await expect(menu.getByRole("menuitem", { name: "As PDF" })).toBeVisible();
    });
  });
});
