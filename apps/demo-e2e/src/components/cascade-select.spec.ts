import { expect, test } from "@playwright/test";

// Narrow enough for the second select of the page to sit in the right half, where three columns do not fit beside its left edge.
const VIEWPORT = { width: 900, height: 800 };

test.describe("Cascade select", () => {
  test.describe("sub-levels", () => {
    test("opened near the right edge of the viewport: stay inside it", async ({ page }) => {
      await page.setViewportSize(VIEWPORT);
      await page.goto("/cascade-select");

      const select = page.locator("cube-cascade-select").nth(1);
      const panel = select.locator(".cube-cascade-select__panel");

      await select.locator(".cube-cascade-select__trigger").focus();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(select.locator(".cube-cascade-select__list")).toHaveCount(3);

      await expect
        .poll(async () => {
          const box = await panel.boundingBox();

          return box === null ? Infinity : box.x + box.width;
        })
        .toBeLessThanOrEqual(VIEWPORT.width);
    });
  });

  test.describe("accessibility tree", () => {
    test("opened with the keyboard: offers its levels as a tree whose groups say that they are expanded", async ({ page }) => {
      await page.goto("/cascade-select");

      const select = page.locator("cube-cascade-select").nth(1);
      const tree = page.getByRole("tree", { name: "Show path" });

      await select.getByRole("combobox").focus();
      await page.keyboard.press("ArrowDown");
      await expect(tree).toBeVisible();
      await expect(tree.getByRole("treeitem", { name: "Germany" })).toHaveAttribute("aria-expanded", "true");
      await expect(tree.getByRole("treeitem", { name: "Austria" })).toHaveAttribute("aria-expanded", "false");
      await expect(tree.getByRole("treeitem", { name: "Bavaria" })).toHaveAttribute("aria-level", "2");
      await expect(page.getByRole("listbox")).toHaveCount(0);
    });
  });
});
