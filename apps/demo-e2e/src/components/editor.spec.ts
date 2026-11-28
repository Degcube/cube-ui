import { Locator, Page, expect, test } from "@playwright/test";
import { centerOf, drag } from "../helpers";

test.describe("Editor", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/editor");
  });

  const editor = (page: Page): Locator => page.getByRole("textbox").first();
  const tool = (page: Page, name: string): Locator => page.getByRole("button", { name, exact: true }).first();
  const toolbar = (page: Page): Locator => page.getByRole("toolbar", { name: "Formatting" }).first();
  const blockFormat = (page: Page): Locator => toolbar(page).getByRole("combobox", { name: "Block format" });
  const pasteHtml = (page: Page, html: string): Promise<void> =>
    editor(page).evaluate((element, markup) => {
      const clipboardData = new DataTransfer();

      // Firefox fills the clipboard of a scripted event from `data` and `dataType` and ignores `clipboardData`.
      const init: ClipboardEventInit & { data: string; dataType: string } = {
        clipboardData,
        data: markup,
        dataType: "text/html",
        bubbles: true,
        cancelable: true,
      };

      clipboardData.setData("text/html", markup);
      element.dispatchEvent(new ClipboardEvent("paste", init));
    }, html);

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

    test("Link with the caret in a link: changes its URL, and an emptied URL removes the link", async ({ page }) => {
      const url = page.getByRole("textbox", { name: "Link URL" });
      const apply = page.getByRole("button", { name: "Apply link" });
      const links = editor(page).getByRole("link");

      await editor(page).click();
      await page.keyboard.press("ControlOrMeta+A");
      await page.keyboard.type("read the docs");
      await page.keyboard.press("ControlOrMeta+A");
      await tool(page, "Link").click();
      await url.fill("https://old.example");
      await apply.click();
      await expect(links).toHaveCount(1);

      await links.click();
      await tool(page, "Link").click();
      await expect(url).toHaveValue("https://old.example");
      await url.fill("https://new.example");
      await apply.click();

      await expect(links).toHaveCount(1);
      await expect(links).toHaveText("read the docs");
      await expect(links).toHaveAttribute("href", "https://new.example");

      await links.click();
      await tool(page, "Link").click();
      await url.fill("");
      await apply.click();

      await expect(links).toHaveCount(0);
      await expect(editor(page)).toHaveText("read the docs");
    });
  });

  test.describe("toolbar keyboard", () => {
    test("Tab into the editor from the control in front of it: stops on one toolbar control, then on the editing area", async ({ page }) => {
      await editor(page).click();
      await page.keyboard.press("Shift+Tab");
      await expect(blockFormat(page)).toBeFocused();

      await page.keyboard.press("Shift+Tab");
      await expect(page.locator("cube-editor").first().locator(":focus")).toHaveCount(0);

      await page.keyboard.press("Tab");
      await expect(blockFormat(page)).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(editor(page)).toBeFocused();
    });

    test("arrow keys, Home and End in the toolbar: move the focus along and around it, leaving the value of the select alone", async ({ page }) => {
      await editor(page).click();
      await page.keyboard.press("Shift+Tab");
      await expect(blockFormat(page)).toBeFocused();

      await page.keyboard.press("ArrowRight");
      await expect(tool(page, "Bold")).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(tool(page, "Italic")).toBeFocused();
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowLeft");
      await expect(blockFormat(page)).toBeFocused();

      await page.keyboard.press("ArrowLeft");
      await expect(tool(page, "Clear formatting")).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(blockFormat(page)).toBeFocused();

      await page.keyboard.press("End");
      await expect(tool(page, "Clear formatting")).toBeFocused();
      await page.keyboard.press("Home");
      await expect(blockFormat(page)).toBeFocused();
      await expect(blockFormat(page)).toHaveValue("p");
    });

    test("Shift+Tab from the editing area: returns to the toolbar control that had the focus last", async ({ page }) => {
      await editor(page).click();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(tool(page, "Italic")).toBeFocused();

      await page.keyboard.press("Tab");
      await expect(editor(page)).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      await expect(tool(page, "Italic")).toBeFocused();

      await page.keyboard.press("Shift+Tab");
      await expect(page.locator("cube-editor").first().locator(":focus")).toHaveCount(0);
    });

    test("Shift+Tab from the editing area after a click on Bold: reaches Bold, which the click left without the focus", async ({ page }) => {
      await editor(page).click();
      await tool(page, "Bold").click();
      await expect(editor(page)).toBeFocused();

      await page.keyboard.press("Shift+Tab");
      await expect(tool(page, "Bold")).toBeFocused();
    });
  });

  test.describe("paste", () => {
    // Only a real engine lets a form control shadow the DOM properties of its form.
    test("HTML with form controls named like DOM properties: inserts its text without the form", async ({ page }) => {
      await editor(page).click();
      await pasteHtml(page, '<form><input name="tagName"><input name="attributes"><input name="childNodes"><input name="nodeType"><b>kept</b></form>');

      await expect(editor(page).locator("b")).toHaveText("kept");
      await expect(editor(page).locator("form, input")).toHaveCount(0);
    });

    test("HTML table: inserts a paragraph per row with a space between its cells", async ({ page }) => {
      await editor(page).click();
      await pasteHtml(page, "<table><tbody><tr><td>Name</td><td>Role</td></tr><tr><td>Ahri</td><td>Mid</td></tr></tbody></table>");

      // Only paragraphs with text count: what an engine adds around an insertion to hold the caret differs.
      await expect(editor(page).locator("p").filter({ hasText: /\S/ })).toHaveText(["Name Role", "Ahri Mid"]);
      await expect(editor(page).locator("table, tr, td")).toHaveCount(0);
    });
  });

  test.describe("drop", () => {
    test("text dragged in from the page: arrives without the classes and styles the engine copies along", async ({ page }) => {
      const source = page.locator(".page__header p");
      const from = await centerOf(source);
      const to = await centerOf(editor(page));

      await source.click({ clickCount: 3 });
      await drag(page, from, to);

      await expect(editor(page)).toContainText("Rich text on a contenteditable area");
      await expect(editor(page).locator("[class], [style]")).toHaveCount(0);
    });
  });
});
