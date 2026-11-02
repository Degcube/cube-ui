import { expect, test } from "@playwright/test";
import { bottomOf, nextFrames } from "../helpers";

test.describe("Select", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/select");
  });

  test.describe("popup", () => {
    test("inside a clipped and transformed container: escapes it through the top layer", async ({ page }) => {
      const trigger = page.getByRole("combobox", { name: "overflow: hidden + transform" });

      // A popup closes on scroll, and the scroll event of an automatic scroll into view only fires in the next frame.
      await trigger.scrollIntoViewIfNeeded();
      await nextFrames(page);
      await trigger.click();

      const listbox = page.getByRole("listbox");

      await expect(listbox).toBeVisible();
      const panel = listbox.locator("..");
      const clip = page.locator("cube-select", { has: trigger }).locator("..");

      expect(await panel.evaluate((element) => element.matches(":popover-open"))).toBe(true);
      expect(await bottomOf(panel)).toBeGreaterThan(await bottomOf(clip));
      await expect(listbox.getByRole("option").first()).toBeVisible();
    });

    test("Escape after a selection: closes with the focus on the trigger", async ({ page }) => {
      const trigger = page.getByRole("combobox", { name: "Role", exact: true }).first();

      await trigger.click();
      await page.getByRole("option").first().click();
      await expect(page.getByRole("listbox")).toBeHidden();
      await expect(trigger).not.toContainText("Pick a role");

      await trigger.click();
      await expect(page.getByRole("listbox")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("listbox")).toBeHidden();
      await expect(trigger).toBeFocused();
    });

    test("arrow key after a mouse click: moves through the options, also in Safari, which does not focus a button on click", async ({ page }) => {
      const trigger = page.getByRole("combobox", { name: "Role", exact: true }).first();

      await trigger.click();
      await page.keyboard.press("ArrowDown");
      await expect(page.getByRole("listbox")).toBeVisible();
      await expect(trigger).toHaveAttribute("aria-activedescendant", /.+/);
    });

    test("press outside: closes", async ({ page }) => {
      await page.getByRole("combobox", { name: "Role", exact: true }).first().click();
      await expect(page.getByRole("listbox")).toBeVisible();

      await page.getByRole("heading", { name: "Basics" }).click();
      await expect(page.getByRole("listbox")).toBeHidden();
    });
  });
});
