import { Locator, Page } from "@playwright/test";

/** As fast as a person can type right after a click. */
export const TYPING_DELAY_MS = 30;

export async function nextFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

export async function centerOf(element: Locator): Promise<{ x: number; y: number }> {
  await element.scrollIntoViewIfNeeded();

  const box = await element.boundingBox();

  if (!box)
    throw new Error("The element has no layout box");

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export async function bottomOf(element: Locator): Promise<number> {
  const box = await element.boundingBox();

  return (box?.y ?? 0) + (box?.height ?? 0);
}

export async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}
