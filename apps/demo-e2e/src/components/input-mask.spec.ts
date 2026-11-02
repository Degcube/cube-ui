import { expect, test } from "@playwright/test";
import { TYPING_DELAY_MS } from "../helpers";

test.describe("Input mask", () => {
  test.describe("typing", () => {
    test("right after a click: formats the value at the right caret position", async ({ page }) => {
      await page.goto("/input-mask");

      const field = page.getByLabel("Clear button", { exact: true }).first();

      await field.click();
      await field.pressSequentially("12312026", { delay: TYPING_DELAY_MS });
      await expect(field).toHaveValue("12/31/2026");
    });
  });
});
