import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The end-to-end suite runs on its own database and ports (NFR-8), so it never
// touches data/accountable.db and can run while `npm run dev` is up.
export const API_PORT = process.env.E2E_API_PORT ?? "8123";
export const WEB_PORT = process.env.E2E_WEB_PORT ?? "5199";
export const E2E_DB = path.join(os.tmpdir(), "accountable-e2e", "e2e.db");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const env = {
  ...(process.env as Record<string, string>),
  ACCOUNTABLE_DB_PATH: E2E_DB,
  ACCOUNTABLE_API_PORT: API_PORT,
  ACCOUNTABLE_WEB_PORT: WEB_PORT,
  ACCOUNTABLE_TEST_MODE: "1",
};

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  // On CI, also an HTML report, which the workflow uploads when the run fails.
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: path.join(root, "playwright-report") }]]
    : [["list"]],
  outputDir: path.join(root, "test-results"),
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: process.env.E2E_BROWSER ? undefined : "chrome",
    browserName: (process.env.E2E_BROWSER as "chromium" | "firefox" | "webkit") ?? "chromium",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "node scripts/api.mjs --reset",
      cwd: root,
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
      // --bypass-lock lets the test server run beside `npm run dev` (separate port and database).
      command: "npm run dev --workspace frontend -- --bypass-lock",
      cwd: root,
      url: `http://localhost:${WEB_PORT}`,
      env,
      reuseExistingServer: false,
      timeout: 60_000,
      stdout: "ignore",
      stderr: "pipe",
    },
  ],
});
