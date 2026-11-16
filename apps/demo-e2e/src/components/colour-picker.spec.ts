import { expect, test } from "@playwright/test";
import { centerOf, drag } from "../helpers";

test.describe("Colour picker", () => {
  test.describe("popup", () => {
    test("Escape after a mouse click: closes with the focus on the trigger", async ({ page }) => {
      await page.goto("/color-picker");

      const trigger = page.getByRole("button", { name: /^Overlay:/ });
      const panel = page.getByRole("dialog");

      await trigger.click();
      await expect(panel).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
    });

    test("click on the padding of the panel: keeps it open", async ({ page }) => {
      await page.goto("/color-picker");

      const panel = page.getByRole("dialog");

      await page.getByRole("button", { name: /^Overlay:/ }).click();
      await panel.click({ position: { x: 3, y: 3 } });

      await expect(panel).toBeVisible();
    });
  });

  test.describe("saturation square", () => {
    test("pointer drag: changes the value", async ({ page }) => {
      await page.goto("/color-picker");

      const square = page.getByRole("slider", { name: "Saturation and brightness" }).first();
      const before = await square.getAttribute("aria-valuetext");
      const from = await centerOf(square);

      await drag(page, from, { x: from.x - 40, y: from.y + 30 });
      await expect(square).not.toHaveAttribute("aria-valuetext", before ?? "");
    });
  });
});
