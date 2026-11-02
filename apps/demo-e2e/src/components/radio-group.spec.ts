import { expect, test } from "@playwright/test";

test.describe("Radio group", () => {
  test.describe("keyboard", () => {
    test("arrow key: moves the selection to the next radio", async ({ page }) => {
      await page.goto("/radio-button");

      const first = page.getByRole("radio").first();

      await first.focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("ArrowDown");
      await expect(page.getByRole("radio").nth(1)).toBeChecked();
      await expect(page.getByRole("radio").nth(1)).toBeFocused();
    });
  });
});
