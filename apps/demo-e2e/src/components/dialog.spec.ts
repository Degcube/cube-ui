import { expect, test } from "@playwright/test";

test.describe("Dialog", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/dialog");
  });

  test.describe("keyboard", () => {
    test("Tab, then Escape: keeps focus inside, then returns it to the opener", async ({ page }) => {
      const opener = page.getByRole("button", { name: "Simple", exact: true });
      const dialog = page.getByRole("dialog", { name: "Simple dialog" });

      await opener.focus();
      await page.keyboard.press("Enter");
      await expect(dialog).toBeVisible();

      for (let press = 0; press < 4; press++) {
        await page.keyboard.press("Tab");
        // Tab may leave the document for the browser UI, but never reaches the page behind a modal dialog.
        expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true);
      }

      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
    });
  });

  test.describe("backdrop", () => {
    test("click: closes, ready to open again right away", async ({ page }) => {
      const opener = page.getByRole("button", { name: "Form with busy state" });
      const dialog = page.getByRole("dialog", { name: "New note" });

      await opener.click();
      await expect(dialog).toBeVisible();

      await page.mouse.click(5, 5);
      await expect(dialog).toBeHidden();

      await opener.click();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await opener.click();
      await expect(dialog).toBeVisible();
    });
  });

  test.describe("reduced motion", () => {
    test("Escape: shortens the leave animation of the panel and the backdrop", async ({ page }) => {
      const dialog = page.getByRole("dialog", { name: "Simple dialog" });

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.getByRole("button", { name: "Simple", exact: true }).click();
      await expect(dialog).toBeVisible();

      // The leaving state ends on its own, so the watcher has to run inside the page and be in place before the key press.
      const leaving = await dialog.evaluateHandle((element) => ({
        durations: new Promise<string[]>((resolve) => {
          const host = element.closest("cube-dialog") as Element;
          const panel = element.querySelector(".cube-dialog__panel") as Element;

          new MutationObserver((_, observer) => {
            if (!host.classList.contains("cube-dialog--leaving"))
              return;

            observer.disconnect();
            resolve([getComputedStyle(panel).animationDuration, getComputedStyle(element, "::backdrop").animationDuration]);
          }).observe(host, { attributes: true, attributeFilter: ["class"] });
        }),
      }));

      await page.keyboard.press("Escape");
      expect(await leaving.evaluate((watcher) => watcher.durations)).toEqual(["0.001s", "0.001s"]);
    });
  });
});
