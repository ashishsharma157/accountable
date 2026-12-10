// Runs pytest, then Vitest, then Playwright; stops at the first failure.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const steps = [
  ["Backend (pytest)", "npm run test:api"],
  ["Frontend (Vitest)", "npm run test --workspace frontend"],
  ["End to end (Playwright)", "npx playwright test --config e2e/playwright.config.ts"],
];

for (const [name, cmd] of steps) {
  console.log(`\n=== ${name} ===\n`);
  const r = spawnSync(cmd, { cwd: root, stdio: "inherit", shell: true });
  if (r.status !== 0) {
    console.error(`\n${name} failed.`);
    process.exit(r.status ?? 1);
  }
}
console.log("\nAll tests passed.");
