import { Page, expect, test } from "@playwright/test";
import { centerOf, drag } from "../helpers";

/** Past the end of every slider track, but not past the viewport: under Playwright, Firefox reports no real pointer position outside it and never ends the drag. */
function rightEdgeOf(page: Page): number {
  return (page.viewportSize()?.width ?? 0) - 1;
}

test.describe("Slider", () => {
  test.describe("pointer drag", () => {
    test("past the end of the track: stops at the max", async ({ page }) => {
      await page.goto("/slider");

      const slider = page.getByRole("slider", { name: "Basic", exact: true });
      const from = await centerOf(slider);

      await drag(page, from, { x: rightEdgeOf(page), y: from.y + 50 });
      await expect(slider).toHaveAttribute("aria-valuenow", "100");
    });

    test("range handle past the other handle: stops at it", async ({ page }) => {
      await page.goto("/slider");

      const handles = page.getByRole("slider", { name: /^Range/ });
      const start = handles.first();

      await expect(start).toBeVisible();

      const from = await centerOf(start);
      const limit = await handles.nth(1).getAttribute("aria-valuenow");

      await drag(page, from, { x: rightEdgeOf(page), y: from.y });
      await expect(start).toHaveAttribute("aria-valuenow", limit ?? "");
    });
  });
});
