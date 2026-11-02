import { expect, test } from "@playwright/test";
import { centerOf, drag } from "../helpers";

test.describe("Table", () => {
  test.describe("column resize handle", () => {
    test("pointer drag: resizes the column", async ({ page }) => {
      await page.goto("/table");
      await page.evaluate(() => localStorage.removeItem("demo-table-columns"));
      await page.reload();

      const handle = page.locator(".cube-table__resizer").first();

      await handle.scrollIntoViewIfNeeded();

      const header = handle.locator("xpath=ancestor::th");
      const width = (await header.boundingBox())?.width ?? 0;
      const from = await centerOf(handle);

      await drag(page, from, { x: from.x + 60, y: from.y });
      await expect.poll(async () => (await header.boundingBox())?.width ?? 0).toBeGreaterThan(width + 30);
    });
  });
});
