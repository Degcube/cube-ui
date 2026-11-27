import { Locator, Page, expect, test } from "@playwright/test";
import { centerOf, drag, nextFrames } from "../helpers";

/** A copy of the header laid out without any width limit shows what its label, icons and padding need right now. */
const headerFits = (cell: HTMLElement): boolean => {
  const copy = cell.cloneNode(true) as HTMLElement;

  copy.style.cssText = "position: absolute; visibility: hidden; display: inline-block; width: auto; min-width: 0; max-width: none";
  cell.closest("cube-table")!.append(copy);
  const needed = copy.getBoundingClientRect().width;

  copy.remove();

  return cell.getBoundingClientRect().width >= needed - 0.5;
};

/** Body cells may wrap, so only content that cannot wrap any further sticks out of them. */
const cellsFit = (header: HTMLElement): boolean => {
  const table = header.closest("table")!;
  const index = Array.from(header.parentElement!.children).indexOf(header);

  return Array.from(table.querySelectorAll(".cube-table__body-row")).every((row) => {
    const cell = row.children[index] as HTMLElement;

    return cell.scrollWidth <= cell.clientWidth;
  });
};

const widthOf = async (element: Locator): Promise<number> => (await element.boundingBox())?.width ?? 0;

const dragBy = async (page: Page, handle: Locator, dx: number): Promise<void> => {
  const from = await centerOf(handle);

  await drag(page, from, { x: from.x + dx, y: from.y });
  await nextFrames(page);
};

test.describe("Table", () => {
  test.describe("column resize handle", () => {
    test.beforeEach(async ({ page }) => {
      await page.goto("/table");
      await page.evaluate(() => localStorage.removeItem("demo-table-columns"));
      await page.reload();
    });

    // The Games column has no `minWidth`, so only its content limits it. Its handle sits near the right edge of a 1280px viewport, so drags
    // to the right stay short: outside the viewport Firefox reports the pointer at x = 0.
    const gamesHandle = (page: Page): Locator => page.locator(".cube-table__resizer").nth(3);

    test("pointer drag: resizes the column", async ({ page }) => {
      const handle = page.locator(".cube-table__resizer").first();
      const header = handle.locator("xpath=ancestor::th");
      const width = await widthOf(header);

      await dragBy(page, handle, 60);
      await expect.poll(() => widthOf(header)).toBeGreaterThan(width + 30);
    });

    test("press on the handle: keeps every column at its width", async ({ page }) => {
      const handle = page.locator(".cube-table__resizer").first();
      const headers = handle.locator("xpath=ancestor::tr").locator("th");
      const widths = async (): Promise<number[]> => headers.evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().width)));
      const from = await centerOf(handle);
      const before = await widths();

      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await nextFrames(page);
      const during = await widths();

      await page.mouse.up();
      expect(during).toEqual(before);
    });

    test("other columns resized before: the first column follows the pointer from the press on and the others keep their widths", async ({ page }) => {
      const handles = page.locator(".cube-table__resizer");
      const headers = handles.first().locator("xpath=ancestor::tr").locator("th");
      const widths = async (): Promise<number[]> => headers.evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().width));

      for (const index of [3, 2, 1])
        await dragBy(page, handles.nth(index), -30);

      const before = await widths();
      const from = await centerOf(handles.first());

      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await nextFrames(page);
      const pressed = await widths();

      // Well inside the room of the column on every platform: its smallest width depends on the fonts of the system.
      await page.mouse.move(from.x - 80, from.y, { steps: 8 });
      await nextFrames(page);
      const moved = await widths();

      await page.mouse.up();

      pressed.forEach((width, index) => expect(Math.abs(width - before[index])).toBeLessThanOrEqual(1));
      expect(Math.abs(moved[0] - (before[0] - 80))).toBeLessThanOrEqual(2);
      moved.slice(1).forEach((width, index) => expect(Math.abs(width - before[index + 1])).toBeLessThanOrEqual(1));
    });

    test("drag wider, then narrower: follows the pointer both ways", async ({ page }) => {
      const handle = gamesHandle(page);
      const header = handle.locator("xpath=ancestor::th");
      const start = await widthOf(header);

      await dragBy(page, handle, 50);
      expect(Math.abs((await widthOf(header)) - (start + 50))).toBeLessThanOrEqual(2);

      await dragBy(page, handle, -30);
      expect(Math.abs((await widthOf(header)) - (start + 20))).toBeLessThanOrEqual(2);
    });

    test("drag far to the left: stops where header and cells still fit their content and stays there after the release", async ({ page }) => {
      const handle = gamesHandle(page);
      const header = handle.locator("xpath=ancestor::th");
      const from = await centerOf(handle);

      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x - 400, from.y, { steps: 8 });
      await nextFrames(page);
      const during = await widthOf(header);

      await page.mouse.up();
      await nextFrames(page);

      expect(await widthOf(header)).toBeCloseTo(during, 0);
      expect(await header.evaluate(headerFits)).toBe(true);
      expect(await header.evaluate(cellsFit)).toBe(true);
    });

    test("drag wider, then far to the left: stops at the same content limit as without the first drag", async ({ page }) => {
      const handle = gamesHandle(page);
      const header = handle.locator("xpath=ancestor::th");

      await dragBy(page, handle, -400);
      const limit = await widthOf(header);

      await dragBy(page, handle, 50);
      expect(Math.abs((await widthOf(header)) - (limit + 50))).toBeLessThanOrEqual(2);

      await dragBy(page, handle, -600);
      expect(Math.abs((await widthOf(header)) - limit)).toBeLessThanOrEqual(1);
    });

    test("content that needs more room than the chosen width: widens the column for as long as it is there", async ({ page }) => {
      const handle = gamesHandle(page);
      const header = handle.locator("xpath=ancestor::th");
      // The demo table has no paginator, so the text of a cell changes the way a new page would.
      const cellText = handle.locator("xpath=ancestor::table").locator(".cube-table__body-row").first().locator(".cube-table__td-content").nth(3);

      await handle.evaluate((element) => element.closest("table")!.scrollIntoView());
      await dragBy(page, handle, -400);
      const chosen = await widthOf(header);
      const original = (await cellText.textContent()) ?? "";

      await cellText.evaluate((element) => (element.textContent = "1234567890123456789012345"));
      await nextFrames(page);
      const widened = await widthOf(header);

      await cellText.evaluate((element, text) => (element.textContent = text), original);
      await nextFrames(page);
      await nextFrames(page);

      expect(widened).toBeGreaterThan(chosen + 50);
      expect(Math.abs((await widthOf(header)) - chosen)).toBeLessThanOrEqual(1);
      expect(await header.evaluate((cell) => cell.style.width)).toBe(`${Math.round(chosen)}px`);
    });

    test("arrow keys after a drag wider: make the column narrower again, down to its content", async ({ page }) => {
      const handle = gamesHandle(page);
      const header = handle.locator("xpath=ancestor::th");

      await dragBy(page, handle, -400);
      const limit = await widthOf(header);

      await dragBy(page, handle, 50);
      const grown = await widthOf(header);

      await handle.focus();
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowLeft");
      await nextFrames(page);
      expect(Math.abs((await widthOf(header)) - (grown - 20))).toBeLessThanOrEqual(1);

      for (let press = 0; press < 5; press++)
        await page.keyboard.press("Shift+ArrowLeft");

      await nextFrames(page);
      expect(Math.abs((await widthOf(header)) - limit)).toBeLessThanOrEqual(1);
      expect(await header.evaluate(headerFits)).toBe(true);
    });
  });
});
