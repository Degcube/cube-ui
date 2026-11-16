import { Locator, Page, expect, test } from "@playwright/test";
import { centerOf } from "../helpers";

test.describe("Toast", () => {
  const toast = (page: Page, summary: string): Locator => page.locator(".cube-toast__item", { hasText: summary });

  // What a pointer would hit: a toast below the backdrop of a modal dialog is drawn, but the backdrop takes the click.
  const isOnTop = async (page: Page, item: Locator): Promise<boolean> => {
    const point = await centerOf(item);

    return page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".cube-toast__item") !== null, point);
  };

  test.beforeEach(async ({ page }) => {
    await page.goto("/toast");
  });

  test.describe("modal dialog", () => {
    test("toast shown while it is open: lies above the backdrop, is announced and closes on a click", async ({ page }) => {
      const dialog = page.getByRole("dialog", { name: "Rename file" });
      const item = toast(page, "Not saved");

      await page.getByRole("button", { name: "Open dialog" }).click();
      await dialog.getByRole("button", { name: "Save" }).click();

      await expect(item).toBeVisible();
      // Inert content has no role in the accessibility tree, so this fails for a toast outside the dialog.
      await expect(page.getByRole("alert").filter({ hasText: "Not saved" })).toBeVisible();
      expect(await isOnTop(page, item)).toBe(true);

      await item.getByRole("button", { name: "Close" }).click();

      await expect(item).toBeHidden();
      await expect(dialog).toBeVisible();
    });

    test("toast shown before it opens: stays on top, and is back on the page once the dialog is closed", async ({ page }) => {
      const dialog = page.getByRole("dialog", { name: "Rename file" });
      const item = toast(page, "Sticky");

      await page.getByRole("button", { name: "Sticky", exact: true }).click();
      await expect(item).toBeVisible();

      await page.getByRole("button", { name: "Open dialog" }).click();
      await expect(dialog).toBeVisible();
      await expect(item).toBeVisible();
      expect(await isOnTop(page, item)).toBe(true);

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(item).toBeVisible();

      await item.getByRole("button", { name: "Close" }).click();
      await expect(item).toBeHidden();
    });
  });
});
