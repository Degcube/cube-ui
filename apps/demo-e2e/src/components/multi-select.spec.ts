import { expect, test } from "@playwright/test";

test.describe("Multi select", () => {
  test.describe("open panel", () => {
    test("click on an option: keeps the focus on the trigger, so Escape still closes the panel", async ({ page }) => {
      await page.goto("/multi-select");

      const select = page.locator("cube-multi-select").first();
      const trigger = select.locator(".cube-multi-select__trigger");
      const panel = select.locator(".cube-multi-select__panel");

      await trigger.click();
      await select.locator(".cube-multi-select__option").first().click();
      await expect(trigger).toBeFocused();
      await expect(panel).toBeVisible();

      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
    });
  });
});
