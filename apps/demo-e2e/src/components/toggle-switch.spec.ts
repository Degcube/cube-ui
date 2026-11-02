import { expect, test } from "@playwright/test";

test.describe("Toggle switch", () => {
  test.describe("keyboard", () => {
    test("Space: toggles through the hidden native input", async ({ page }) => {
      await page.goto("/toggle-switch");

      const toggle = page.getByRole("switch").first();
      const checked = await toggle.isChecked();

      await toggle.focus();
      await page.keyboard.press("Space");
      expect(await toggle.isChecked()).toBe(!checked);
    });
  });
});
