import { Locator, Page, expect, test } from "@playwright/test";

const ERROR_ID = /[0-9a-f]{32}/;

const log = (page: Page): Locator => page.locator("pre.output").last();
const button = (page: Page, name: string): Locator => page.getByRole("button", { name, exact: true });

async function errorIdIn(element: Locator): Promise<string> {
  await expect(element).toContainText(ERROR_ID);

  const [id] = ERROR_ID.exec((await element.textContent()) ?? "") ?? [];

  return id ?? "";
}

test.describe("Diagnostics", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/diagnostics");
    await expect(page.getByRole("heading", { name: "Diagnostics" })).toBeVisible();
  });

  test.describe("tab title", () => {
    test("by default: shows the page and the app name", async ({ page }) => {
      await expect(page).toHaveTitle("Diagnostics · Cube UI");
    });
  });

  test.describe("logger", () => {
    test("sensitive context: redacts the values", async ({ page }) => {
      await button(page, "Sensitive context").click();

      await expect(log(page)).toContainText("Login attempt");
      await expect(log(page)).toContainText("[redacted]");
      await expect(log(page)).not.toContainText("hunter2");
      await expect(log(page)).not.toContainText("abc123");
    });
  });

  test.describe("failed request", () => {
    test("error the caller handles: logs it with the correlation id", async ({ page }) => {
      await button(page, "500").click();

      const id = await errorIdIn(page.getByText(/^Last request:/));

      await expect(log(page)).toContainText(id);
    });

    test("unhandled error: shows the same id in the toast and the log", async ({ page }) => {
      await button(page, "Request without error handling").click();

      const id = await errorIdIn(page.getByText(/^Error ID:/));

      // Once from the request log and once from the error handler, so the toast shows the id of the request and not a new one.
      await expect(log(page)).toContainText(new RegExp(`${id}.*${id}`, "s"));
      await expect(log(page)).not.toContainText("secret-in-url");
    });
  });

  test.describe("click handler", () => {
    test("error thrown: reports it in a toast and the log", async ({ page }) => {
      await button(page, "Throw in handler").click();

      await expect(page.getByText("Something went wrong")).toBeVisible();
      await expect(log(page)).toContainText("Thrown in a click handler");
    });
  });
});
