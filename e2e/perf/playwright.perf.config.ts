import { defineConfig } from "@playwright/test";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// On-demand performance run (NFR-4, R-SEARCH-3): `npm run test:perf`.
// Loads the large data set (1,000 organizations, 5,000 contacts, 2,000 deals, 20,000 activities)
// into its own database and checks each screen shows its data within 1 s.
const API_PORT = "8124";
const WEB_PORT = "5198";
const DB = path.join(os.tmpdir(), "accountable-e2e", "perf.db");
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const env = {
  ...(process.env as Record<string, string>),
  ACCOUNTABLE_DB_PATH: DB,
  ACCOUNTABLE_API_PORT: API_PORT,
  ACCOUNTABLE_WEB_PORT: WEB_PORT,
};

export default defineConfig({
  testDir: ".",
  testMatch: "*.perf.ts",
  workers: 1,
  timeout: 120_000,
  reporter: [["list"]],
  outputDir: path.join(root, "test-results", "perf"),
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: "node scripts/seed.mjs --large && node scripts/api.mjs",
      cwd: root,
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      env,
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: "ignore",
      stderr: "pipe",
    },
    {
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
