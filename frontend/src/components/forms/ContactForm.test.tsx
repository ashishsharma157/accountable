import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Contact } from "../../api/types";
import { type ApiCall, paged, renderInApp, stubApi } from "../../test/appHelpers";
import { ContactForm } from "./ContactForm";

afterEach(() => vi.unstubAllGlobals());

const ann: Contact = {
  id: 3,
  name: "Ann Lee",
  email: "ann@acme.com",
  phone: null,
  job_title: "CTO",
  organization_id: 4,
  organization_name: "Acme",
  status: "qualified",
};

const orgs = paged([
  { id: 4, name: "Acme", industry: "Retail" },
  { id: 6, name: "Brightline", industry: null },
]);

function renderForm(props: { record?: Contact; prefill?: Partial<Contact> } = {}) {
  const calls = stubApi(({ method, url }) =>
    method === "GET" && url.startsWith("/api/organizations") ? orgs : { id: 1 },
  );
  const onClose = vi.fn();
  renderInApp(<ContactForm {...props} onClose={onClose} />);
  return { calls, onClose, user: userEvent.setup() };
}

const saves = (calls: ApiCall[]) => calls.filter((c) => c.method !== "GET");

test("a new contact is created with the organization chosen in the picker", async () => {
  const { calls, onClose, user } = renderForm();
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeInTheDocument();
  await user.type(screen.getByLabelText(/^Name/), "Ann Lee");
  await user.type(screen.getByLabelText("Email"), "ann@acme.com");
  await user.type(screen.getByLabelText("Phone"), "555");
  await user.selectOptions(screen.getByLabelText("Status"), "customer");
  await user.click(screen.getByRole("button", { name: "Organization" }));
  expect(await screen.findByText("Retail")).toBeInTheDocument();
  await user.click(screen.getByRole("option", { name: /Brightline/ }));
  expect(screen.getByRole("button", { name: "Organization" })).toHaveTextContent("Brightline");
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(saves(calls)).toEqual([
    {
      method: "POST",
      url: "/api/contacts",
      body: {
        name: "Ann Lee",
        email: "ann@acme.com",
        phone: "555",
        job_title: null,
        status: "customer",
        organization_id: 6,
      },
    },
  ]);
  expect(await screen.findByText("Contact saved")).toBeInTheDocument();
});

test("a prefilled organization is kept, and can be cleared", async () => {
  const { calls, onClose, user } = renderForm({
    prefill: { organization_id: 4, organization_name: "Acme" },
  });
  expect(screen.getByRole("button", { name: "Organization" })).toHaveTextContent("Acme");
  await user.click(screen.getByRole("button", { name: "Clear organization" }));
  expect(screen.getByRole("button", { name: "Organization" })).toHaveTextContent(
    "Choose an organization",
  );
  await user.type(screen.getByLabelText(/^Name/), "Bo");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(saves(calls)[0].body).toMatchObject({ organization_id: null });
});

test("an email that isn't one is refused", async () => {
  const { calls, user } = renderForm();
  await user.type(screen.getByLabelText(/^Name/), "Ann");
  await user.type(screen.getByLabelText("Email"), "ann@");
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter an email like name@example.com")).toBeInTheDocument();
  expect(saves(calls)).toEqual([]);
});

test("editing a contact shows its details and saves changes", async () => {
  const { calls, onClose, user } = renderForm({ record: ann });
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeInTheDocument();
  expect(screen.getByLabelText("Job title")).toHaveValue("CTO");
  expect(screen.getByLabelText("Status")).toHaveValue("qualified");
  await user.clear(screen.getByLabelText("Job title"));
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(saves(calls)[0]).toMatchObject({
    method: "PATCH",
    url: "/api/contacts/3",
    body: { job_title: null, organization_id: 4 },
  });
});

test("a failed save says why", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  const onClose = vi.fn();
  renderInApp(<ContactForm record={ann} onClose={onClose} />);
  await userEvent.setup().click(screen.getByRole("button", { name: "Save" }));
  expect(
    await screen.findByText("Can't reach Accountable's server. Is it running?"),
  ).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});
