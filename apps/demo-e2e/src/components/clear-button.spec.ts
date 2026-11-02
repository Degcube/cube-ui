import { expect, test } from "@playwright/test";
import { TYPING_DELAY_MS } from "../helpers";

test.describe("Clear button", () => {
  test.describe("click", () => {
    for (const { name, path, label, typed, cleared } of [
      { name: "number", path: "/input-number", label: "Clearable", typed: "", cleared: "" },
      { name: "password", path: "/password", label: "Clear button", typed: "secret", cleared: "" },
      { name: "mask", path: "/input-mask", label: "Clear button", typed: "12345678", cleared: "__/__/____" },
    ]) {
      test(`${name} field: keeps focus after the click`, async ({ page }) => {
        await page.goto(path);

        const field = page.getByLabel(label, { exact: true }).first();

        await field.click();
        await field.pressSequentially(typed, { delay: TYPING_DELAY_MS });

        await page
          .locator("cube-input-number, cube-password, cube-input-mask")
          .filter({ has: field })
          .getByRole("button", { name: /^Clear/ })
          .click();

        await expect(field).toBeFocused();
        await expect(field).toHaveValue(cleared);
      });
    }
  });
});
