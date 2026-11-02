import { Locator, Page, expect, test } from "@playwright/test";

const STORES = [
  { name: "Signals", path: "/state-signals" },
  { name: "NgRx SignalStore", path: "/state-signal-store" },
  { name: "signalSlice", path: "/state-signal-slice" },
  { name: "RxJS", path: "/state-rxjs" },
];
const REFERENCE = /[0-9a-f]{32}/;

const order = (page: Page, id: number): Locator => page.getByRole("row", { name: String(id) });
const action = (row: Locator, name: string): Locator => row.getByRole("button", { name, exact: true });
const serverDown = (page: Page): Locator => page.locator("cube-orders-server-switch").getByText("Server down");
const reload = (page: Page): Locator => page.getByRole("button", { name: "Reload", exact: true });

/** The old rows stay on screen during a load, so only a check after this one sees the answer of the server. */
async function loadEnd(page: Page): Promise<void> {
  const spinner = page.getByRole("status", { name: "Loading" });

  await spinner.waitFor();
  await spinner.waitFor({ state: "hidden" });
}

for (const { name, path } of STORES) {
  test.describe(`Orders with ${name}`, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto(path);
      await expect(order(page, 1001)).toBeVisible();
    });

    test.describe("URL state", () => {
      test("page, sort and filter: stay in the URL across back and reload", async ({ page }) => {
        const shipped = page.getByRole("button", { name: "Shipped", exact: true });

        await page.getByRole("button", { name: "Next page" }).click();
        await expect(page).toHaveURL(/first=5/);
        await expect(order(page, 1006)).toBeVisible();

        await page.goBack();
        await expect(order(page, 1001)).toBeVisible();

        await page.getByRole("button", { name: "Total" }).click();
        await expect(page).toHaveURL(/sort=total&dir=1/);

        await shipped.click();
        await expect(page).toHaveURL(/status=shipped/);
        await expect(page.getByRole("button", { name: "Ship", exact: true })).toHaveCount(0);

        await page.reload();
        await expect(shipped).toHaveAttribute("aria-pressed", "true");
        await expect(page.getByRole("button", { name: "Reopen", exact: true }).first()).toBeVisible();
        await expect(page.getByRole("button", { name: "Ship", exact: true })).toHaveCount(0);
      });
    });

    test.describe("status save", () => {
      test("server up: saves the status", async ({ page }) => {
        const row = order(page, 1001);

        await action(row, "Ship").click();
        await expect(row).toContainText("shipped");
        await expect(action(row, "Reopen")).toBeEnabled();

        await reload(page).click();
        await loadEnd(page);
        await expect(row).toContainText("shipped");
      });

      test("server down: rolls back the row with its reference", async ({ page }) => {
        const row = order(page, 1001);

        await serverDown(page).click();
        await action(row, "Ship").click();
        await expect(row).toContainText("shipped");

        await expect(page.getByText("Order not saved")).toBeVisible();
        await expect(page.getByText(/^Reference /)).toHaveText(REFERENCE);
        await expect(action(row, "Ship")).toBeEnabled();
        await expect(row).toContainText("open");
      });

      test("server down: logs the failure with the reference of the toast", async ({ page }) => {
        const row = order(page, 1001);

        await serverDown(page).click();
        await action(row, "Ship").click();

        const reference = await page.getByText(/^Reference /).textContent();
        const log = page.locator("cube-orders-log pre");

        await expect(log).toContainText("[orders] Order status not saved");
        await expect(log).toContainText(reference?.replace("Reference ", "") ?? "missing");
      });
    });

    test.describe("list load", () => {
      test("server down: keeps the rows, then recovers on a retry", async ({ page }) => {
        const banner = page.getByRole("alert").filter({ hasText: "could not be loaded" });

        await serverDown(page).click();
        await reload(page).click();
        await expect(banner).toContainText(REFERENCE);
        await expect(order(page, 1001)).toBeVisible();

        await serverDown(page).click();
        await banner.getByRole("button", { name: "Try again" }).click();
        await loadEnd(page);
        await expect(banner).toBeHidden();
        await expect(order(page, 1001)).toBeVisible();
      });
    });
  });
}
