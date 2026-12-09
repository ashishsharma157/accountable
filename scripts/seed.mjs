// `npm run seed`: deletes the database and recreates it with the sample data.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const extra = process.argv.slice(2);
const r = spawnSync("uv", ["run", "python", "-m", "app.seed", ...extra], {
  cwd: path.join(root, "backend"),
  stdio: "inherit",
  env: process.env,
});
process.exit(r.status ?? 1);
