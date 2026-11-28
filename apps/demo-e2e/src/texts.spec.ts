import { expect, test } from "@playwright/test";

test.describe("Texts and languages", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/texts");
  });

  test.describe("language switch in the sidebar", () => {
    test("German chosen: translates the components on the page and keeps the choice over a reload", async ({ page }) => {
      const sidebar = page.locator("aside");

      await expect(page.getByRole("navigation", { name: "Pagination" })).toHaveCount(2);

      await sidebar.getByRole("button", { name: "Deutsch" }).click();

      await expect(page.getByRole("navigation", { name: "Seitennavigation" })).toHaveCount(2);
      await expect(page.getByText("1 - 10 von 120")).toBeVisible();
      await expect(page.getByRole("button", { name: "Heute" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Passwort anzeigen" })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Pagination" })).toHaveCount(0);

      await page.reload();

      await expect(page.getByRole("navigation", { name: "Seitennavigation" })).toHaveCount(2);
      await expect(sidebar.getByRole("button", { name: "English" })).toBeVisible();
    });

    test("German chosen on one page: is still in use on the next page", async ({ page }) => {
      await page.locator("aside").getByRole("button", { name: "Deutsch" }).click();
      await page.getByRole("link", { name: "Paginator" }).click();

      await expect(page.getByRole("navigation", { name: "Seitennavigation" }).first()).toBeVisible();
    });
  });

  test.describe("locale", () => {
    test("Swiss German chosen: formats numbers its way, leaves a fixed locale and the English texts alone", async ({ page }) => {
      await page.getByRole("group", { name: "Locale" }).getByRole("button", { name: "de-CH" }).click();

      await expect(page.getByLabel("Number", { exact: true })).toHaveValue(/^1[’']234[’']567\.89$/);
      await expect(page.getByLabel("Fixed to en-US")).toHaveValue("1,234,567.89");
      await expect(page.getByText(/1 - 10 of 12[’']345/)).toBeVisible();
      await expect(page.getByRole("button", { name: "Today" })).toBeVisible();
    });

    test("German texts with the en-US locale: translates the texts and keeps the English number format", async ({ page }) => {
      await page.locator("aside").getByRole("button", { name: "Deutsch" }).click();
      await page.getByRole("group", { name: "Locale" }).getByRole("button", { name: "en-US" }).click();

      await expect(page.getByText("1 - 10 von 12,345")).toBeVisible();
      await expect(page.getByLabel("Number", { exact: true })).toHaveValue("1,234,567.89");
    });
  });

  test.describe("change a text", () => {
    test("new placeholder applied: shows in the selects that have none of their own", async ({ page }) => {
      await page.getByLabel("Placeholder of every select").fill("Pick a role…");
      await page.getByRole("button", { name: "Apply" }).click();

      await expect(page.getByLabel("Role", { exact: true })).toHaveText("Pick a role…");
      await expect(page.getByLabel("Role with its own placeholder")).toHaveText("Set on the component");
    });
  });

  test.describe("add a language", () => {
    test("French added: switches to it and keeps English where French has no text", async ({ page }) => {
      await page.getByRole("button", { name: "Add French and switch to it" }).click();

      await expect(page.getByText("1 - 10 sur 120")).toBeVisible();
      await expect(page.getByRole("button", { name: "Aujourd'hui" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Previous month" })).toBeVisible();
      await expect(page.getByRole("group", { name: "Language" }).getByRole("button", { name: "Français" })).toHaveAttribute("aria-pressed", "true");
    });
  });
});
