import { test, expect, freshData, expectAccessible } from "./fixtures";

freshData();

function isoInDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("log, edit and delete an activity with a follow-up on a contact", async ({ page }) => {
  await page.goto("/contacts/5");
  const name = (await page.getByRole("heading", { level: 1 }).innerText()).trim();
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await expect(dialog.getByRole("button", { name: "Contact", exact: true })).toContainText(name);
  await dialog.getByText("Call", { exact: true }).click();
  await dialog.getByLabel("Description").fill("Called about the pilot timeline");
  await dialog.getByLabel("Follow-up date").fill(isoInDays(3));
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Activity saved")).toBeVisible();

  const timeline = page.getByRole("list", { name: `Timeline for ${name}` });
  const first = timeline.getByRole("listitem").first();
  await expect(first).toContainText("Called about the pilot timeline");
  await expect(first).toContainText("Today,");
  await expect(first.getByRole("checkbox", { name: "Mark done" })).not.toBeChecked();
  await page.reload();
  await expect(timeline.getByRole("listitem").first()).toContainText(
    "Called about the pilot timeline",
  );

  // Edit it.
  await timeline
    .getByRole("listitem")
    .first()
    .getByRole("button", { name: /Actions for activity/ })
    .click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const edit = page.getByRole("dialog", { name: "Edit activity" });
  await edit.getByLabel("Description").fill("Called about the pilot start date");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(timeline.getByRole("listitem").first()).toContainText(
    "Called about the pilot start date",
  );

  // Mark done and undo from the timeline.
  await timeline.getByRole("listitem").first().getByRole("checkbox", { name: "Mark done" }).check();
  await expect(
    timeline.getByRole("listitem").first().getByRole("checkbox", { name: "Done" }),
  ).toBeChecked();
  await timeline.getByRole("listitem").first().getByRole("checkbox", { name: "Done" }).uncheck();
  await expect(
    timeline.getByRole("listitem").first().getByRole("checkbox", { name: "Mark done" }),
  ).not.toBeChecked();

  // Delete it.
  await timeline
    .getByRole("listitem")
    .first()
    .getByRole("button", { name: /Actions for activity/ })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page
    .getByRole("dialog", { name: "Delete this activity?" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByText("Activity deleted")).toBeVisible();
  await expect(timeline).not.toContainText("Called about the pilot start date");
});

test("log an activity on a deal; it shows on the deal and its contact; stage changes can't be edited", async ({
  page,
}) => {
  const list = await (await page.request.get("/api/deals?stage=negotiation&page_size=50")).json();
  const deal = list.items.find((d: { main_contact_id: number | null }) => d.main_contact_id);
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await expect(dialog.getByRole("button", { name: "Deal", exact: true })).toContainText(deal.name);
  await expect(dialog.getByRole("button", { name: "Contact", exact: true })).toContainText(
    deal.contact_name,
  );
  await dialog.getByText("Email", { exact: true }).click();
  await dialog.getByLabel("Description").fill("Sent the final contract");
  await dialog.getByLabel("Follow-up date").fill(isoInDays(1));
  await dialog.getByRole("button", { name: "Save" }).click();
  const timeline = page.getByRole("list", { name: `Timeline for ${deal.name}` });
  await expect(timeline.getByRole("listitem").first()).toContainText("Sent the final contract");
  await expect(timeline.getByRole("listitem").first()).toContainText("Tomorrow");

  const stageEntry = timeline.getByRole("listitem").filter({ hasText: "Moved from" }).first();
  await expect(stageEntry).toBeVisible();
  await expect(stageEntry.getByRole("button")).toHaveCount(0);

  await page.goto(`/contacts/${deal.main_contact_id}`);
  await expect(
    page
      .getByRole("list", { name: /Timeline for/ })
      .getByRole("listitem")
      .first(),
  ).toContainText("Sent the final contract");
  await expectAccessible(page);
});
