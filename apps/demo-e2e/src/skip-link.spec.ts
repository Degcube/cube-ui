import { expect, test } from "@playwright/test";

const DEEP_ROUTE = "/state-rxjs?status=shipped";

test.describe("App shell", () => {
  test.describe("skip link", () => {
    test("Enter on a deep route: moves the focus to the main content and stays on the URL", async ({ page }) => {
      await page.goto(DEEP_ROUTE);

      await page.getByRole("link", { name: "Skip to main content" }).focus();
      await page.keyboard.press("Enter");

      await expect(page.locator("main")).toBeFocused();
      await expect(page).toHaveURL(DEEP_ROUTE);
    });
  });
});
