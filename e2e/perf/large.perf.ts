import { test, expect, type Page } from "@playwright/test";

const LIMIT_MS = 1000;

async function timed(page: Page, path: string, ready: (p: Page) => Promise<void>): Promise<number> {
  const t0 = Date.now();
  await page.goto(path);
  await ready(page);
  return Date.now() - t0;
}

test("each screen shows its data within 1 s with the large data set", async ({ page }) => {
  // Warm up: the dev server compiles modules on first load, which a real visit after the first doesn't pay.
  for (const p of ["/", "/organizations", "/contacts", "/deals", "/pipeline", "/contacts/1"]) {
    await page.goto(p);
    await page.waitForLoadState("networkidle");
  }
  const results: Record<string, number> = {};
  results.dashboard = await timed(page, "/", (p) => expect(p.getByTestId("kpi-pipeline")).toBeVisible());
  results.organizations = await timed(page, "/organizations", (p) => expect(p.getByText("1,000 organizations")).toBeVisible());
  results.contacts = await timed(page, "/contacts", (p) => expect(p.getByRole("button", { name: /^All 5,000/ })).toBeVisible().then(() => expect(p.getByRole("row").nth(1)).toBeVisible()));
  results.deals = await timed(page, "/deals", (p) => expect(p.getByRole("row").nth(1)).toBeVisible());
  results.pipeline = await timed(page, "/pipeline", (p) => expect(p.getByTestId("deal-card").first()).toBeVisible());
  results["contact page"] = await timed(page, "/contacts/1", (p) => expect(p.getByTestId("timeline-item").first()).toBeVisible());
  results["contacts sorted by organization"] = await timed(page, "/contacts?sort=organization&dir=desc&page=40", (p) =>
    expect(p.getByRole("row").nth(1)).toBeVisible(),
  );
  console.table(results);
  for (const [screen, ms] of Object.entries(results)) expect(ms, screen).toBeLessThan(LIMIT_MS);
});

test("global search answers in under 200 ms", async ({ page }) => {
  await page.request.get("/api/search?q=an"); // warm
  const times: number[] = [];
  for (const q of ["an", "son", "tech", "Ma", "renewal", "@"]) {
    const t0 = Date.now();
    const r = await page.request.get(`/api/search?q=${encodeURIComponent(q)}`);
    times.push(Date.now() - t0);
    expect(r.ok()).toBeTruthy();
  }
  console.log("search ms:", times.join(", "));
  expect(Math.max(...times)).toBeLessThan(200);
});
