import { Locator, Page, expect, test } from "@playwright/test";
import { bottomOf, nextFrames } from "../helpers";

/** Short enough to cap every popup, tall enough to leave the overlay its minimum height. */
const SHORT_VIEWPORT = { width: 1280, height: 300 };

/** A popup closes on scroll and resize, so the page has to settle before the click. */
async function openInShortViewport(page: Page, trigger: Locator): Promise<void> {
  await page.setViewportSize(SHORT_VIEWPORT);
  await trigger.scrollIntoViewIfNeeded();
  await nextFrames(page);
  await trigger.click();
}

test.describe("Overlay panel", () => {
  test.describe("height", () => {
    for (const { name, path, token, panel, trigger } of [
      {
        name: "select",
        path: "/select",
        token: "--cube-select-panel-max-height",
        panel: ".cube-select__panel",
        trigger: (page: Page): Locator => page.getByRole("combobox", { name: "Role", exact: true }).first(),
      },
      {
        name: "split button",
        path: "/split-button",
        token: "--cube-split-button-panel-max-height",
        panel: ".cube-split-button__panel",
        trigger: (page: Page): Locator => page.locator("cube-split-button").first().getByRole("button").last(),
      },
    ]) {
      test(`${name} with a low panel-max-height token: stops at the token`, async ({ page }) => {
        await page.goto(path);
        await page.addStyleTag({ content: `:root { ${token}: 60px; }` });
        await trigger(page).click();

        const popup = page.locator(panel);

        await expect(popup).toBeVisible();
        expect((await popup.boundingBox())?.height).toBe(60);
      });

      test(`${name} with a panel-max-height token above the free room: stops at the viewport`, async ({ page }) => {
        await page.goto(path);
        await page.addStyleTag({ content: `:root { ${token}: 2000px; }` });
        await openInShortViewport(page, trigger(page));

        const popup = page.locator(panel);

        await expect(popup).toBeVisible();
        expect((await popup.boundingBox())?.y).toBeGreaterThanOrEqual(0);
        expect(await bottomOf(popup)).toBeLessThanOrEqual(SHORT_VIEWPORT.height);
      });
    }

    for (const { name, path, panel, trigger } of [
      {
        name: "date picker",
        path: "/date-picker",
        panel: ".cube-date-picker__panel",
        trigger: (page: Page): Locator => page.getByLabel("Date", { exact: true }).first(),
      },
      { name: "password", path: "/password", panel: ".cube-password__panel", trigger: (page: Page): Locator => page.getByLabel("Overlay (default)").first() },
      {
        name: "colour picker",
        path: "/color-picker",
        panel: ".cube-color-picker__panel:popover-open",
        trigger: (page: Page): Locator => page.getByRole("button", { name: /^Overlay:/ }),
      },
    ]) {
      test(`${name} without a token: stays capped to the free room`, async ({ page }) => {
        await page.goto(path);
        await openInShortViewport(page, trigger(page));

        const popup = page.locator(panel).first();

        await expect(popup).toBeVisible();

        const cap = await popup.evaluate((element) => Number.parseFloat(getComputedStyle(element).maxHeight));

        expect(cap).toBeGreaterThan(0);
        expect(cap).toBeLessThan(SHORT_VIEWPORT.height);
        expect(await bottomOf(popup)).toBeLessThanOrEqual(SHORT_VIEWPORT.height);
      });
    }
  });
});
