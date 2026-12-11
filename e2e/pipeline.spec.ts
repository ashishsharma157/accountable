import {
  test,
  expect,
  freshData,
  column,
  cards,
  cardNames,
  dragTo,
  money,
  expectAccessible,
} from "./fixtures";

freshData();
// Tall enough that every drop point is clear of the window's auto-scroll zones (see dragTo).
test.use({ viewport: { width: 1440, height: 1200 } });

test("drag to another column: lands where dropped, totals change at once, the deals table agrees, and it stays after a reload", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const name = (await cardNames(page, "proposal"))[0];
  const negBefore = await cardNames(page, "negotiation");
  const expectedBefore = money(await page.getByTestId("board-expected").innerText());
  const propValueBefore = money(
    await column(page, "proposal").getByTestId("col-value").innerText(),
  );

  // Hold the server's answer so we can see the board change before it arrives.
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });
  await dragTo(page, cards(page, "proposal").first(), cards(page, "negotiation").nth(0), "lower");
  await expect
    .poll(() => cardNames(page, "negotiation"))
    .toEqual([negBefore[0], name, ...negBefore.slice(1)]);
  await expect
    .poll(async () => money(await page.getByTestId("board-expected").innerText()))
    .toBeGreaterThan(expectedBefore);
  expect(money(await column(page, "proposal").getByTestId("col-value").innerText())).toBeLessThan(
    propValueBefore,
  );
  const response = page.waitForResponse((r) => r.url().includes("/move"));
  release();
  expect((await response).ok()).toBeTruthy();
  await page.unroute("**/api/deals/*/move");

  await page.reload();
  expect((await cardNames(page, "negotiation")).slice(0, 2)).toEqual([negBefore[0], name]);

  await page.goto(`/deals?q=${encodeURIComponent(name)}`);
  const row = page.getByRole("row", { name, exact: true });
  await expect(row).toContainText("Negotiation");
  await expect(row).toContainText("75%");
});

test("order within a column: drag lower and higher, and the order is kept after a reload", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const before = await cardNames(page, "qualified");
  const moved1 = page.waitForResponse((r) => r.url().includes("/move"));
  await dragTo(page, cards(page, "qualified").nth(0), cards(page, "qualified").nth(2), "lower");
  await moved1;
  const lower = [before[1], before[2], before[0], ...before.slice(3)];
  await expect.poll(() => cardNames(page, "qualified")).toEqual(lower);
  await page.reload();
  expect(await cardNames(page, "qualified")).toEqual(lower);

  const moved2 = page.waitForResponse((r) => r.url().includes("/move"));
  await dragTo(page, cards(page, "qualified").nth(3), cards(page, "qualified").nth(0), "upper");
  await moved2;
  const higher = [lower[3], ...lower.slice(0, 3), ...lower.slice(4)];
  await expect.poll(() => cardNames(page, "qualified")).toEqual(higher);
  await page.reload();
  expect(await cardNames(page, "qualified")).toEqual(higher);
});

test("drag to Won closes the deal: close date today, contact becomes customer, timeline entry, board totals drop", async ({
  page,
}) => {
  const board = await (await page.request.get("/api/pipeline")).json();
  const neg = board.columns.find((c: { stage: string }) => c.stage === "negotiation");
  const deal = neg.deals.find((d: { main_contact_id: number | null }) => d.main_contact_id);
  const contactBefore = await (
    await page.request.get(`/api/contacts/${deal.main_contact_id}`)
  ).json();
  expect(contactBefore.status).not.toBe("customer");

  await page.goto("/pipeline");
  const valueBefore = money(await page.getByTestId("board-value").innerText());
  const expectedBefore = money(await page.getByTestId("board-expected").innerText());
  const card = cards(page, "negotiation").filter({ hasText: deal.name });
  const moved3 = page.waitForResponse((r) => r.url().includes("/move"));
  await dragTo(page, card, cards(page, "won").first(), "upper");
  await moved3;
  await expect(cards(page, "won").first()).toContainText(deal.name);
  await expect(column(page, "won").getByTestId("col-expected")).toHaveText("Not in board totals");
  await expect
    .poll(async () => money(await page.getByTestId("board-value").innerText()))
    .toBe(valueBefore - deal.value_cents / 100);
  expect(money(await page.getByTestId("board-expected").innerText())).toBeCloseTo(
    expectedBefore - deal.expected_revenue_cents / 100,
    2,
  );

  const contact = await (await page.request.get(`/api/contacts/${deal.main_contact_id}`)).json();
  expect(contact.status).toBe("customer");
  await page.goto(`/deals/${deal.id}`);
  const d = new Date();
  const today = `${d.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]} ${d.getFullYear()}`;
  await expect(page.getByRole("region", { name: "Details" })).toContainText(today);
  await expect(
    page
      .getByRole("list", { name: /Timeline for/ })
      .getByRole("listitem")
      .first(),
  ).toContainText("Moved from Negotiation → to Won");
});

test("Add deal in the Proposal column creates a deal at Proposal with 50%, at the top", async ({
  page,
}) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal in Proposal" }).click();
  const dialog = page.getByRole("dialog", { name: "New deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("proposal");
  await expect(dialog.getByLabel("Probability of close")).toHaveValue("50");
  await dialog.getByLabel("Name").fill("Column-added deal");
  await dialog.getByLabel("Value (USD)").fill("4000");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(cards(page, "proposal").first()).toContainText("Column-added deal");
  await expect(
    cards(page, "proposal").first().getByRole("img", { name: "50% probability" }),
  ).toBeVisible();
});

test("late cards show the late badge; the Late filter and the filter box narrow the cards and mark the totals Filtered", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const late = page.getByTestId("deal-card").filter({ hasText: /Late ·/ });
  await expect(late).toHaveCount(5);
  await page.getByRole("button", { name: /^Late/ }).click();
  await expect(page).toHaveURL(/filter=late/);
  await expect(page.getByTestId("deal-card")).toHaveCount(5);
  await expect(page.getByTestId("board-count")).toHaveText("5");
  await expect(page.getByRole("region", { name: "Board totals" })).toContainText("Filtered");
  await page.getByRole("button", { name: "All deals" }).click();
  const name = (await cardNames(page, "new"))[0];
  await page.getByRole("searchbox", { name: "Filter cards" }).fill(name);
  await expect(page.getByTestId("deal-card").first()).toContainText(name);
  await expect(page.getByRole("region", { name: "Board totals" })).toContainText("Filtered");
  await expect.poll(async () => page.getByTestId("deal-card").count()).toBeLessThan(10);
});

test("a rejected move puts the card back and shows a toast", async ({ page, consoleErrors }) => {
  await page.goto("/pipeline");
  const before = await cardNames(page, "new");
  await page.route("**/api/deals/*/move", (route) =>
    route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ detail: "Test failure" }),
    }),
  );
  await dragTo(page, cards(page, "new").first(), cards(page, "qualified").first(), "upper");
  await expect(page.getByText(/Couldn't move .* It's back where it was\./)).toBeVisible();
  await expect.poll(() => cardNames(page, "new")).toEqual(before);
  // The browser logs the forced 500; that's the point of this test.
  consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((e) => !e.includes("500")));
});

test("clicking a card opens the deal, and the pipeline passes the axe scan", async ({ page }) => {
  await page.goto("/pipeline");
  await expectAccessible(page);
  const name = (await cardNames(page, "lost"))[0];
  await cards(page, "lost")
    .first()
    .locator("text=" + name)
    .click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
});
