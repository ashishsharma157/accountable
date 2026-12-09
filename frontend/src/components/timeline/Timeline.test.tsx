import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { Activity } from "../../api/types";
import { Providers } from "../../App";
import { Timeline } from "./Timeline";

const base: Omit<Activity, "id" | "occurred_at" | "description"> = {
  type: "note", contact_id: 1, contact_name: "Ann", deal_id: 2, deal_name: "Acme renewal", deal_stage: "proposal",
  follow_up_date: null, done: false, from_stage: null, to_stage: null, follow_up_status: null,
};

test("newest first and stage changes as compact entries", () => {
  const items: Activity[] = [
    { ...base, id: 1, occurred_at: "2026-12-01T09:00:00", description: "Oldest" },
    { ...base, id: 3, occurred_at: "2026-12-05T09:00:00", description: "Same time, higher id" },
    { ...base, id: 2, occurred_at: "2026-12-05T09:00:00", description: "Same time, lower id" },
    { ...base, id: 4, occurred_at: "2026-12-06T10:00:00", type: "stage_change", description: "Moved from Proposal to Negotiation", from_stage: "proposal", to_stage: "negotiation" },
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
