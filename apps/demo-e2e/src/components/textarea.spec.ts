import { expect, test } from "@playwright/test";

test.describe("Textarea", () => {
  test.describe("long content", () => {
    test("auto resize: grows up to maxRows", async ({ page }) => {
      await page.goto("/textarea");

      const growing = page.getByLabel("Grows with the content");
      const capped = page.getByLabel("At most 3 rows");
      const height = (await growing.boundingBox())?.height ?? 0;
      const lines = "one\ntwo\nthree\nfour\nfive\nsix";

      await growing.fill(lines);
      await capped.fill(lines);

      await expect.poll(async () => (await growing.boundingBox())?.height ?? 0).toBeGreaterThan(height * 3);
      await expect.poll(async () => capped.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
      await expect.poll(async () => growing.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true);
    });
  });
});
