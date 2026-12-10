// Starts the backend with uv. Used by `npm run dev` and by the Playwright webServer.
// --reset deletes the database file first (tests only); startup then reseeds it.
import { spawn } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const port = process.env.ACCOUNTABLE_API_PORT ?? "8000";
const realDb = path.join(root, "data", "accountable.db");

if (args.includes("--reset")) {
  const db = path.resolve(root, process.env.ACCOUNTABLE_DB_PATH ?? realDb);
  if (db === path.resolve(realDb)) {
    console.error("--reset is for tests only and refuses the real database.");
    process.exit(1);
  }
  for (const f of [db, `${db}-wal`, `${db}-shm`]) if (existsSync(f)) rmSync(f);
}

const uvArgs = [
  "run",
  "uvicorn",
  "app.main:app",
  "--app-dir",
  "backend",
  "--host",
  "127.0.0.1",
  "--port",
  port,
];
if (args.includes("--reload")) uvArgs.push("--reload", "--reload-dir", "backend");
if (process.env.ACCOUNTABLE_TEST_MODE) uvArgs.push("--log-level", "warning");

const child = spawn("uv", uvArgs, { cwd: root, stdio: "inherit", env: process.env });
const stop = () => child.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => process.exit(code ?? 0));
