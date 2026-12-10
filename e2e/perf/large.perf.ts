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
  results.dashboard = await timed(page, "/", (p) =>
    expect(p.getByTestId("kpi-pipeline")).toBeVisible(),
  );
  results.organizations = await timed(page, "/organizations", (p) =>
    expect(p.getByText("1,000 organizations")).toBeVisible(),
  );
  results.contacts = await timed(page, "/contacts", (p) =>
    expect(p.getByRole("button", { name: /^All 5,000/ }))
      .toBeVisible()
      .then(() => expect(p.getByRole("row").nth(1)).toBeVisible()),
  );
  results.deals = await timed(page, "/deals", (p) =>
    expect(p.getByRole("row").nth(1)).toBeVisible(),
  );
  results.pipeline = await timed(page, "/pipeline", (p) =>
    expect(p.getByTestId("deal-card").first()).toBeVisible(),
  );
  results["contact page"] = await timed(page, "/contacts/1", (p) =>
    expect(p.getByTestId("timeline-item").first()).toBeVisible(),
  );
  results["contacts sorted by organization"] = await timed(
    page,
    "/contacts?sort=organization&dir=desc&page=40",
    (p) => expect(p.getByRole("row").nth(1)).toBeVisible(),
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

test("long columns: Show more survives a move and leaving the page; Move down works from the last card shown", async ({
  page,
}) => {
  // This test changes card order, so it runs last.
  await page.goto("/pipeline");
  const board = await (await page.request.get("/api/pipeline")).json();
  const long = board.columns.find((c: { count: number }) => c.count > 80);
  const col = page.getByTestId(`column-${long.stage}`);
  const cards = col.getByTestId("deal-card");
  await expect(cards).toHaveCount(50);
  await col.getByRole("button", { name: "Show 30 more" }).click();
  await expect(cards).toHaveCount(80);

  // Move down from the last card shown (R-PIPE-6): the next card isn't loaded, yet it's enabled
  // and moves the card one place down in the whole column.
  const before = await (
    await page.request.get(`/api/pipeline/${long.stage}?offset=79&limit=2`)
  ).json();
  const [tailName, nextName] = before.deals.map((d: { name: string }) => d.name);
  await col.getByRole("button", { name: `Move ${tailName} to…` }).click();
  const down = page.getByRole("menuitem", { name: "Move down" });
  await expect(down).toBeEnabled();
  await expect(page.getByRole("menuitem", { name: "Bottom of column" })).toBeEnabled();
  await down.click();
  await expect(page.getByText(/Couldn't move/)).toHaveCount(0);
  await expect
    .poll(async () =>
      (
        await (await page.request.get(`/api/pipeline/${long.stage}?offset=79&limit=2`)).json()
      ).deals.map((d: { name: string }) => d.name),
    )
    .toEqual([nextName, tailName]);
  // It left view: the message bar says where it went, and focus moved to "Show more" (NFR-6).
  await expect(page.getByTestId("move-message")).toContainText(`Moved ${tailName} to position 81`);
  await expect(page.getByTestId("move-message")).toContainText("below the cards shown");
  await expect(col.getByRole("button", { name: /^Show \d+ more$/ })).toBeFocused();

  // The loaded cards stayed after the move's refetch, and after leaving and coming back.
  await expect(cards).toHaveCount(79);
  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("kpi-pipeline")).toBeVisible();
  await page.getByRole("link", { name: "Pipeline" }).click();
  await page.waitForLoadState("networkidle");
  await expect(cards).toHaveCount(79);
});

test("filtered board: Move down from the last card shown passes the next matching card", async ({
  page,
}) => {
  await page.goto("/pipeline?filter=late");
  const board = await (await page.request.get("/api/pipeline?filter=late")).json();
  const long = board.columns.find((c: { count: number }) => c.count > 51);
  const col = page.getByTestId(`column-${long.stage}`);
  await expect(col.getByTestId("deal-card")).toHaveCount(50);
  const list = async () =>
    (
      await (
        await page.request.get(`/api/pipeline/${long.stage}?filter=late&offset=49&limit=2`)
      ).json()
    ).deals.map((d: { name: string }) => d.name);
  const [lastShown, nextMatching] = await list();
  await col.getByRole("button", { name: `Move ${lastShown} to…` }).click();
  await page.getByRole("menuitem", { name: "Move down" }).click();
  // Among the late cards it now comes after the next late card, not just after a hidden one.
  await expect.poll(list).toEqual([nextMatching, lastShown]);
  await expect(page.getByTestId("move-message")).toContainText(`Moved ${lastShown}`);
  await expect(col.getByRole("button", { name: /^Show \d+ more$/ })).toBeFocused();
});
