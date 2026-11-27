import { defineConfig, devices } from "@playwright/test";

const PORT = 4310;
const BASE_URL = `http://localhost:${PORT}`;
const IS_CI = !!process.env["CI"];

export default defineConfig({
  testDir: "./src",
  outputDir: "../../dist/playwright-results",
  fullyParallel: true,
  forbidOnly: IS_CI,
  // Playwright takes half the cores by default. A CI runner has nothing else to do with the other half.
  workers: IS_CI ? "100%" : undefined,
  reporter: IS_CI ? [["github"], ["html", { outputFolder: "../../dist/playwright-report", open: "never" }]] : "list",
  use: { baseURL: BASE_URL, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: `node tools/serve-demo-dist.mjs ${PORT}`,
    cwd: "../..",
    url: BASE_URL,
  },
});
