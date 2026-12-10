import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, expect, freshData } from "./fixtures";
import { E2E_DB } from "./playwright.config";

freshData();

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

/** Start a second, brand-new backend process on the same database file. */
async function startBackend(port: number): Promise<ChildProcess> {
  // Run the project's Python directly (not through `uv run`), so killing it stops the server on every OS.
  const python =
    process.platform === "win32"
      ? path.join(root, ".venv", "Scripts", "python.exe")
      : path.join(root, ".venv", "bin", "python");
  const child = spawn(
    python,
    [
      "-m",
      "uvicorn",
      "app.main:app",
      "--app-dir",
      "backend",
      "--port",
      String(port),
      "--log-level",
      "warning",
    ],
    {
      cwd: root,
      env: { ...process.env, ACCOUNTABLE_DB_PATH: E2E_DB },
      stdio: "ignore",
    },
  );
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/api/meta`);
      if (r.ok) return child;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error("backend didn't start");
}

test("changes are written to the database and survive a backend restart", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Persistence Check Ltd");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();

  const port = 8199;
  const backend = await startBackend(port);
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/organizations?q=Persistence%20Check`);
    const body = await r.json();
    expect(body.items.map((o: { name: string }) => o.name)).toEqual(["Persistence Check Ltd"]);
  } finally {
    const exited = new Promise((r) => backend.once("exit", r));
    backend.kill();
    await exited;
  }
  await page.reload();
  await expect(page.getByText("26 organizations")).toBeVisible();
});

test("npm run seed brings back the sample data", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Seed Me Away Ltd");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Organization saved")).toBeVisible();

  const r = spawnSync("npm", ["run", "seed"], {
    cwd: root,
    env: { ...process.env, ACCOUNTABLE_DB_PATH: E2E_DB },
    shell: true,
    encoding: "utf8",
  });
  expect(r.status, r.stderr).toBe(0);
  expect(r.stdout).toContain("Sample data loaded");

  await page.reload();
  await expect(page.getByText("25 organizations")).toBeVisible();
  await expect(page.getByText("Seed Me Away Ltd")).toHaveCount(0);
  await expect(page.getByText("Persistence Check Ltd")).toHaveCount(0);
});
