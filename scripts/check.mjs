// Runs every check and fails if any fails. `--quick` leaves out the
// end-to-end tests. Each check runs even if an earlier one failed, so one
// run shows everything to fix.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const quick = process.argv.includes("--quick");

const staticChecks = [
  ["Prettier", "npx prettier --check ."],
  ["ESLint", "npx eslint --max-warnings 0 ."],
  ["ruff format", "uv run ruff format --check"],
  ["ruff check", "uv run ruff check"],
  ["tsc (frontend)", "npm run typecheck --workspace frontend"],
  ["tsc (e2e)", "npm exec --workspace frontend -- tsc -p ../e2e/tsconfig.json"],
  ["ty", "uv run ty check"],
  ["gitleaks", "node scripts/gitleaks.mjs"],
];
const tests = quick
  ? [
      ["Backend tests with coverage (pytest)", "npm run test:api"],
      ["Frontend tests with coverage (Vitest)", "npm run test:web"],
    ]
  : [["All tests (npm test)", "npm test"]];

const failed = [];
for (const [name, command] of [...staticChecks, ...tests]) {
  console.log(`\n=== ${name} ===\n`);
  const result = spawnSync(command, { cwd: root, stdio: "inherit", shell: true });
  if (result.status !== 0) failed.push(name);
}

if (failed.length > 0) {
  console.error(`\nFailed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`\nAll checks passed${quick ? " (end-to-end tests skipped)" : ""}.`);
