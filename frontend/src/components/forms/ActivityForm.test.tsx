import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Activity } from "../../api/types";
import { type ApiCall, jsonResponse, paged, renderInApp, stubApi } from "../../test/appHelpers";
import { ActivityForm } from "./ActivityForm";

afterEach(() => vi.unstubAllGlobals());

const call: Activity = {
  id: 7,
  type: "call",
  description: "Talked pricing",
  occurred_at: "2026-12-01T09:30:00",
  contact_id: 3,
  contact_name: "Ann Lee",
  deal_id: null,
  deal_name: null,
  deal_stage: null,
  follow_up_date: "2026-12-12",
  done: false,
  from_stage: null,
  to_stage: null,
  follow_up_status: "upcoming",
};

const deals = paged([
  { id: 20, name: "Big deal", organization_name: "Acme", main_contact_id: 3, contact_name: "Ann" },
  { id: 21, name: "Small deal", organization_name: null, main_contact_id: null },
]);
const contacts = paged([{ id: 9, name: "Bo Chen", organization_name: null, email: "bo@x.io" }]);

function renderForm(props: { record?: Activity; prefill?: Partial<Activity> } = {}) {
  const calls = stubApi(({ method, url }) => {
    if (method !== "GET") return { id: 1 };
    if (url.startsWith("/api/deals")) return deals;
    return contacts;
  });
  const onClose = vi.fn();
  renderInApp(<ActivityForm {...props} onClose={onClose} />);
  return { calls, onClose, user: userEvent.setup() };
}

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");

test("an activity needs a description and a contact or deal", async () => {
  const { calls, user } = renderForm();
  expect(screen.getByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Note" })).toBeChecked();
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter a description")).toBeInTheDocument();
  expect(screen.getByText("Choose a contact, a deal or both")).toHaveAttribute("role", "alert");
  expect(screen.getByRole("button", { name: "Contact" })).toHaveAccessibleDescription(
    "Choose a contact, a deal or both",
  );
  expect(saves(calls)).toEqual([]);
});

test("choosing a deal fills in its main contact and the activity is saved", async () => {
  const { calls, onClose, user } = renderForm();
  await user.click(screen.getByRole("radio", { name: "Email" }));
  await user.type(screen.getByLabelText(/^Description/), "Sent the quote");
  await user.click(screen.getByRole("button", { name: "Deal" }));
  await user.click(await screen.findByRole("option", { name: /Big deal/ }));
  expect(screen.getByRole("button", { name: "Contact" })).toHaveTextContent("Ann");
  expect(screen.queryByText("Choose a contact, a deal or both")).toHaveAttribute(
    "id",
    "act-contact-hint",
  );
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(saves(calls)).toEqual([
    {
      method: "POST",
      url: "/api/activities",
      body: expect.objectContaining({
        type: "email",
        description: "Sent the quote",
        contact_id: 3,
        deal_id: 20,
        follow_up_date: null,
      }),
    },
  ]);
  expect(await screen.findByText("Activity saved")).toBeInTheDocument();
});

test("a deal with no main contact leaves the contact as it is", async () => {
  const { user } = renderForm({ prefill: { contact_id: 9, contact_name: "Bo Chen" } });
  expect(screen.getByRole("button", { name: "Contact" })).toHaveTextContent("Bo Chen");
  await user.click(screen.getByRole("button", { name: "Deal" }));
  await user.click(await screen.findByRole("option", { name: /Small deal/ }));
  expect(screen.getByRole("button", { name: "Contact" })).toHaveTextContent("Bo Chen");
  await user.click(screen.getByRole("button", { name: "Clear deal" }));
  expect(screen.getByRole("button", { name: "Deal" })).toHaveTextContent("Choose a deal");
});

test("a prefilled deal is shown", () => {
  renderForm({ prefill: { deal_id: 20, deal_name: "Big deal" } });
  expect(screen.getByRole("button", { name: "Deal" })).toHaveTextContent("Big deal");
  expect(screen.getByRole("button", { name: "Contact" })).toHaveTextContent("Choose a contact");
});

test("editing an activity shows its details and saves changes", async () => {
  const { calls, onClose, user } = renderForm({ record: call });
  expect(screen.getByRole("dialog", { name: "Edit activity" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Call" })).toBeChecked();
  expect(screen.getByLabelText(/^When it happened/)).toHaveValue("2026-12-01T09:30");
  expect(screen.getByLabelText("Follow-up date")).toHaveValue("2026-12-12");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(saves(calls)[0]).toMatchObject({
    method: "PATCH",
    url: "/api/activities/7",
    body: { type: "call", occurred_at: "2026-12-01T09:30:00", contact_id: 3, deal_id: null },
  });
});

test("a stage change is edited as a note", () => {
  renderForm({ record: { ...call, type: "stage_change" } });
  expect(screen.getByRole("radio", { name: "Note" })).toBeChecked();
});

test("a failed save says why", async () => {
  stubApi(() => jsonResponse({ detail: [{ msg: "Value error, Too far ahead" }] }, 422));
  const onClose = vi.fn();
  renderInApp(<ActivityForm record={call} onClose={onClose} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Too far ahead")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});
