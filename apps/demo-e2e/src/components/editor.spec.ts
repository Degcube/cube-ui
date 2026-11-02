import { Locator, Page, expect, test } from "@playwright/test";

test.describe("Editor", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/editor");
  });

  const editor = (page: Page): Locator => page.getByRole("textbox").first();
  const tool = (page: Page, name: string): Locator => page.getByRole("button", { name, exact: true }).first();

  test.describe("toolbar", () => {
    test("Bold on selected text: formats it with the focus in the editor", async ({ page }) => {
      await editor(page).click();
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type("hello");
      await page.keyboard.press("ControlOrMeta+A");
      await tool(page, "Bold").click();

      await expect(editor(page).locator("b, strong")).toHaveText("hello");
      await expect(editor(page)).toBeFocused();
    });

    test("Link on selected text: refuses an unsafe URL, then applies a safe one", async ({ page }) => {
      const url = page.getByRole("textbox", { name: "Link URL" });

      await editor(page).click();
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type("docs");
      await page.keyboard.press("ControlOrMeta+A");
      await tool(page, "Link").click();

      await url.fill("javascript:alert(1)");
      await expect(page.getByRole("button", { name: "Apply link" })).toBeDisabled();

      await url.fill("https://example.com");
      await page.getByRole("button", { name: "Apply link" }).click();
      await expect(editor(page).getByRole("link", { name: "docs" })).toHaveAttribute("href", "https://example.com");
    });
  });
});
