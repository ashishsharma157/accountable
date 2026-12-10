import { test, expect, freshData, cards, cardNames } from "./fixtures";

freshData();

test("keyboard only: Space, arrows and Space move a card to the next column, with each step announced", async ({
  page,
}) => {
  await page.goto("/pipeline");
  const name = (await cardNames(page, "new"))[1];
  const count = (await cardNames(page, "new")).length;
  const link = cards(page, "new")
    .nth(1)
    .getByRole("link", { name: new RegExp(`^${name}`) });
  await link.focus();
  await expect(link).toBeFocused();
  const bar = page.getByTestId("move-message");
  await page.keyboard.press("Space");
  await expect(bar).toHaveText(
    `Picked up ${name}. New, position 2 of ${count}. Use arrow keys to move, Space to drop, Esc to cancel.`,
  );
  await expect(bar).toHaveAttribute("role", "status");
  await page.keyboard.press("ArrowRight");
  await expect(bar).toContainText(`${name}: Qualified, position`);
  const moved1 = page.waitForResponse((r) => r.url().includes("/move"));
  await page.keyboard.press("Space");
  await expect(bar).toContainText(`Dropped ${name} in Qualified`);
  await moved1;
  await expect.poll(() => cardNames(page, "qualified")).toContain(name);
  await page.reload();
  expect(await cardNames(page, "qualified")).toContain(name);
  expect(await cardNames(page, "new")).not.toContain(name);
  const deal = (await (await page.request.get(`/api/deals?q=${encodeURIComponent(name)}`)).json())
    .items[0];
  expect(deal.stage).toBe("qualified");
  expect(deal.probability).toBe(25);
});

test("keyboard only: arrows within a column, and Esc cancels a move", async ({ page }) => {
  await page.goto("/pipeline");
  const before = await cardNames(page, "proposal");
  const link = cards(page, "proposal").first().getByRole("link").first();
  await link.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("move-message")).toContainText(
    `${before[0]}: Proposal, position 2 of`,
  );
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("move-message")).toContainText(
    `Move cancelled. ${before[0]} is back in Proposal, position 1 of`,
  );
  expect(await cardNames(page, "proposal")).toEqual(before);

  await link.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  const moved2 = page.waitForResponse((r) => r.url().includes("/move"));
  await page.keyboard.press("Space");
  await moved2;
  await expect
    .poll(() => cardNames(page, "proposal"))
    .toEqual([before[1], before[0], ...before.slice(2)]);
  await page.reload();
  expect(await cardNames(page, "proposal")).toEqual([before[1], before[0], ...before.slice(2)]);
});

test("the Move to… menu moves a card to another stage", async ({ page }) => {
  await page.goto("/pipeline");
  const name = (await cardNames(page, "negotiation"))[0];
  await cards(page, "negotiation")
    .first()
    .getByRole("button", { name: `Move ${name} to…` })
    .click();
  const moved3 = page.waitForResponse((r) => r.url().includes("/move"));
  await page.getByRole("menuitem", { name: "Lost" }).click();
  await moved3;
  await expect(cards(page, "lost").first()).toContainText(name);
  await page.reload();
  await expect(cards(page, "lost").first()).toContainText(name);

  await cards(page, "lost")
    .first()
    .getByRole("button", { name: `Move ${name} to…` })
    .click();
  const moved4 = page.waitForResponse((r) => r.url().includes("/move"));
  await page.getByRole("menuitem", { name: "Move down" }).click();
  await moved4;
  await expect(cards(page, "lost").nth(1)).toContainText(name);
});
