import { expect, test } from "@playwright/test";

test.describe("Tree select", () => {
  test.describe("open panel", () => {
    test("click on the toggler of a node: keeps the focus on the trigger, so the arrow keys and Escape still work", async ({ page }) => {
      await page.goto("/tree-select");

      const select = page.locator("cube-tree-select").first();
      const trigger = select.locator(".cube-tree-select__trigger");
      const panel = select.locator(".cube-tree-select__panel");

      await trigger.click();
      await select.locator(".cube-tree-select__toggler").first().click();
      await expect(trigger).toBeFocused();

      await page.keyboard.press("ArrowDown");
      await expect(trigger).toHaveAttribute("aria-activedescendant", /.+/);

      await page.keyboard.press("Escape");
      await expect(panel).toHaveCount(0);
    });
  });
});
