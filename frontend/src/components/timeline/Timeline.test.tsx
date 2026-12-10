import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Activity } from "../../api/types";
import { Providers } from "../../App";
import { FormHost } from "../forms/FormHost";
import { ConfirmDeleteHost } from "../ui/ConfirmDelete";
import { Timeline } from "./Timeline";

const base: Omit<Activity, "id" | "occurred_at" | "description"> = {
  type: "note",
  contact_id: 1,
  contact_name: "Ann",
  deal_id: 2,
  deal_name: "Acme renewal",
  deal_stage: "proposal",
  follow_up_date: null,
  done: false,
  from_stage: null,
  to_stage: null,
  follow_up_status: null,
};

test("newest first and stage changes as compact entries", () => {
  const items: Activity[] = [
    { ...base, id: 1, occurred_at: "2026-12-01T09:00:00", description: "Oldest" },
    { ...base, id: 3, occurred_at: "2026-12-05T09:00:00", description: "Same time, higher id" },
    { ...base, id: 2, occurred_at: "2026-12-05T09:00:00", description: "Same time, lower id" },
    {
      ...base,
      id: 4,
      occurred_at: "2026-12-06T10:00:00",
      type: "stage_change",
      description: "Moved from Proposal to Negotiation",
      from_stage: "proposal",
      to_stage: "negotiation",
    },
  ];
  render(
    <MemoryRouter>
      <Providers>
        <Timeline items={items} context="deal" label="Timeline" today="2026-12-08" />
      </Providers>
    </MemoryRouter>,
  );
  const rows = within(screen.getByRole("list", { name: "Timeline" })).getAllByRole("listitem");
  expect(rows.map((r) => r.textContent?.replace(/\s+/g, " "))).toEqual([
    expect.stringContaining("Moved from Proposal → to Negotiation"),
    expect.stringContaining("Same time, higher id"),
    expect.stringContaining("Same time, lower id"),
    expect.stringContaining("Oldest"),
  ]);
  // Stage changes have no edit or delete; on a deal page the deal link is left out.
  expect(within(rows[0]).queryByRole("button")).toBeNull();
  expect(within(rows[1]).getByRole("button", { name: /Actions for activity/ })).toBeInTheDocument();
  expect(within(rows[1]).getByRole("link", { name: "Ann" })).toBeInTheDocument();
  expect(within(rows[1]).queryByRole("link", { name: "Acme renewal" })).toBeNull();
});

test("an empty timeline shows its empty line", () => {
  render(
    <MemoryRouter>
      <Providers>
        <Timeline items={[]} context="deal" label="Timeline" emptyText="Nothing logged yet." />
      </Providers>
    </MemoryRouter>,
  );
  expect(screen.queryByRole("list")).toBeNull();
  expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
});

test("on the dashboard, links lead to the contact and the deal, or say they were deleted", () => {
  const items: Activity[] = [
    { ...base, id: 1, occurred_at: "2026-12-08T09:05:00", description: "Both links" },
    {
      ...base,
      id: 2,
      occurred_at: "2026-12-07T09:00:00",
      description: "Gone note",
      contact_id: null,
      deal_id: null,
    },
    {
      ...base,
      id: 3,
      occurred_at: "2026-12-06T09:00:00",
      type: "stage_change",
      description: "Gone stage change",
      contact_id: null,
      deal_id: null,
      from_stage: "new",
      to_stage: "qualified",
    },
    {
      ...base,
      id: 4,
      occurred_at: "2025-11-06T09:00:00",
      type: "stage_change",
      description: "Stage change with a contact only",
      deal_id: null,
      from_stage: "new",
      to_stage: "qualified",
    },
  ];
  render(
    <MemoryRouter>
      <Providers>
        <Timeline items={items} context="dashboard" label="Recent" today="2026-12-08" />
      </Providers>
    </MemoryRouter>,
  );
  const rows = within(screen.getByRole("list", { name: "Recent" })).getAllByRole("listitem");
  expect(within(rows[0]).getByRole("link", { name: "Ann" })).toHaveAttribute("href", "/contacts/1");
  expect(within(rows[0]).getByRole("link", { name: "Acme renewal" })).toHaveAttribute(
    "href",
    "/deals/2",
  );
  expect(rows[0]).toHaveTextContent("Today, 9:05");
  expect(within(rows[0]).getByLabelText("Note")).toBeInTheDocument();
  expect(rows[1]).toHaveTextContent("Deleted record");
  expect(rows[1]).toHaveTextContent("Yesterday, 9:00");
  expect(rows[2]).toHaveTextContent("Deleted deal");
  expect(within(rows[3]).getByRole("link", { name: "Ann" })).toBeInTheDocument();
  expect(rows[3]).toHaveTextContent("Deleted deal");
  expect(rows[3]).toHaveTextContent("6 Nov 2025, 9:00");
});

test("on a contact page, the contact link is left out and follow-ups show their state", () => {
  const items: Activity[] = [
    {
      ...base,
      id: 1,
      type: "call",
      occurred_at: "2026-12-01T09:00:00",
      description: "Open call",
      follow_up_date: "2026-12-10",
    },
    {
      ...base,
      id: 2,
      type: "email",
      occurred_at: "2026-12-02T09:00:00",
      description: "Done email",
      follow_up_date: "2026-12-05",
      done: true,
    },
  ];
  render(
    <MemoryRouter>
      <Providers>
        <Timeline items={items} context="contact" label="Timeline" today="2026-12-08" />
      </Providers>
    </MemoryRouter>,
  );
  const rows = within(screen.getByRole("list", { name: "Timeline" })).getAllByRole("listitem");
  expect(within(rows[0]).queryByRole("link", { name: "Ann" })).toBeNull();
  expect(within(rows[0]).getByLabelText("Email")).toBeInTheDocument();
  expect(within(rows[0]).getByRole("checkbox", { name: "Done" })).toBeChecked();
  expect(rows[0]).toHaveTextContent("Follow-up 3 days ago");
  expect(within(rows[1]).getByLabelText("Call")).toBeInTheDocument();
  expect(within(rows[1]).getByRole("checkbox", { name: "Mark done" })).not.toBeChecked();
  expect(rows[1]).toHaveTextContent("10 Dec");
});

test("the actions menu edits or deletes an activity", async () => {
  const user = userEvent.setup();
  const items: Activity[] = [
    { ...base, id: 9, occurred_at: "2026-12-01T09:00:00", description: "Lunch notes" },
  ];
  render(
    <MemoryRouter>
      <Providers>
        <Timeline items={items} context="deal" label="Timeline" today="2026-12-08" />
        <FormHost />
        <ConfirmDeleteHost />
      </Providers>
    </MemoryRouter>,
  );
  const actions = screen.getByRole("button", { name: "Actions for activity: Lunch notes" });
  await user.click(actions);
  await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
  expect(await screen.findByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  await user.click(actions);
  await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
  expect(await screen.findByRole("dialog", { name: "Delete this activity?" })).toBeInTheDocument();
});

test("a follow-up's checkbox follows its saved state when that changes", () => {
  const item = (done: boolean): Activity => ({
    ...base,
    id: 1,
    occurred_at: "2026-12-01T09:00:00",
    description: "Call back",
    follow_up_date: "2026-12-10",
    done,
  });
  const view = (done: boolean) => (
    <MemoryRouter>
      <Providers>
        <Timeline items={[item(done)]} context="deal" label="Timeline" today="2026-12-08" />
      </Providers>
    </MemoryRouter>
  );
  const { rerender } = render(view(false));
  expect(screen.getByRole("checkbox", { name: "Mark done" })).not.toBeChecked();
  rerender(view(true));
  expect(screen.getByRole("checkbox", { name: "Done" })).toBeChecked();
});
