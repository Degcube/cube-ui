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

  test.describe("keyboard", () => {
    test("opened with ArrowDown: the menu takes the focus, names its highlighted entry and Escape hands the focus back", async ({ page }) => {
      await page.goto("/split-button");

      const toggle = page.locator("cube-split-button").first().getByRole("button").last();
      const menu = page.getByRole("menu");

      await toggle.focus();
      await page.keyboard.press("ArrowDown");
      await expect(menu).toBeFocused();
      await expect(toggle).not.toHaveAttribute("aria-activedescendant");

      const first = await menu.getAttribute("aria-activedescendant");

      expect(first).toBeTruthy();
      await page.keyboard.press("ArrowDown");
      await expect(menu).not.toHaveAttribute("aria-activedescendant", first!);
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(toggle).toBeFocused();
    });

    test("Tab in the open menu: closes it and moves on behind the split button", async ({ page }) => {
      await page.goto("/split-button");

      const splitButton = page.locator("cube-split-button").first();
      const menu = page.getByRole("menu");

      await splitButton.getByRole("button").last().focus();
      await page.keyboard.press("ArrowDown");
      await expect(menu).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(menu).toBeHidden();
      await expect(splitButton.locator(":focus")).toHaveCount(0);
      await expect(page.locator("cube-split-button").nth(1).locator(":focus")).toHaveCount(1);
    });
  });
});
