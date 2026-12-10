import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { Organization } from "../../api/types";
import { jsonResponse, renderInApp, stubApi } from "../../test/appHelpers";
import { OrganizationForm } from "./OrganizationForm";

afterEach(() => vi.unstubAllGlobals());

const acme: Organization = {
  id: 5,
  name: "Acme",
  website: "https://acme.com",
  industry: "Retail",
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
  created_at: "2026-01-01T00:00:00",
  updated_at: "2026-01-01T00:00:00",
};

function renderForm(props: { record?: Organization } = {}) {
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderInApp(<OrganizationForm {...props} onClose={onClose} onSaved={onSaved} />);
  return { onClose, onSaved, user: userEvent.setup() };
}

test("a new organization needs a name, then is created", async () => {
  const calls = stubApi(() => ({ ...acme, id: 8 }));
  const { onClose, onSaved, user } = renderForm();
  expect(screen.getByRole("dialog", { name: "New organization" })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter a name")).toBeInTheDocument();
  expect(screen.getByLabelText(/^Name/)).toHaveAttribute("aria-invalid", "true");

  await user.type(screen.getByLabelText(/^Name/), "Acme");
  await user.type(screen.getByLabelText("Website"), "acme.com");
  await user.type(screen.getByLabelText("Industry"), "Retail");
  await user.click(screen.getByRole("button", { name: "Save" }));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls).toEqual([
    {
      method: "POST",
      url: "/api/organizations",
      body: { name: "Acme", website: "https://acme.com", industry: "Retail", notes: null },
    },
  ]);
  expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }));
  expect(await screen.findByText("Organization saved")).toBeInTheDocument();
});

test("a website that isn't one is refused", async () => {
  stubApi();
  const { user } = renderForm();
  await user.type(screen.getByLabelText("Website"), "not a site");
  await user.tab();
  expect(await screen.findByText("Enter a website like example.com")).toBeInTheDocument();
});

test("editing shows the website without its scheme and saves changes", async () => {
  const calls = stubApi(() => acme);
  const { onClose, user } = renderForm({ record: acme });
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeInTheDocument();
  expect(screen.getByLabelText("Website")).toHaveValue("acme.com");
  await user.type(screen.getByLabelText("Notes"), "Key account");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(calls[0]).toMatchObject({
    method: "PATCH",
    url: "/api/organizations/5",
    body: { notes: "Key account" },
  });
});

test("the server's reason is shown when a save fails, and the form stays open", async () => {
  stubApi(() => jsonResponse({ detail: "That name is taken" }, 409));
  const { onClose, user } = renderForm({ record: acme });
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("That name is taken")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});

test("an unreadable reply shows a general message", async () => {
  stubApi(() => new Response("<html>", { status: 200 }));
  const { onClose, user } = renderForm({ record: acme });
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("That didn't save. Try again.")).toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});
