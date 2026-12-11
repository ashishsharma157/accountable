import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router-dom";
import { vi } from "vitest";
import { FormHost } from "./components/forms/FormHost";
import { Header } from "./components/layout/Header";
import { Shell } from "./components/layout/Shell";
import { CommandPalette } from "./components/search/CommandPalette";
import { ShortcutsPanel } from "./components/search/ShortcutsPanel";
import { ConfirmDeleteHost } from "./components/ui/ConfirmDelete";
import { setTheme } from "./lib/theme";
import { renderInApp, stubApi } from "./test/appHelpers";
import type { PageActions } from "./ui";
import { usePageActions } from "./usePageActions";

afterEach(() => vi.unstubAllGlobals());

function Page({ actions }: { actions: PageActions }) {
  usePageActions(actions);
  return (
    <>
      <Header title="Test page" />
      <label>
        Notes
        <input />
      </label>
    </>
  );
}

function renderShell(actions: PageActions = {}) {
  stubApi(() => ({ organizations: [], contacts: [], deals: [] }));
  renderInApp(
    <Routes>
      <Route
        element={
          <Shell
            hosts={
              <>
                <FormHost />
                <ConfirmDeleteHost />
                <CommandPalette />
                <ShortcutsPanel />
              </>
            }
          />
        }
      >
        <Route index element={<Page actions={actions} />} />
        <Route path="other" element={<p>Other page</p>} />
        <Route path="*" element={<p>Somewhere else</p>} />
      </Route>
    </Routes>,
  );
  return userEvent.setup();
}

const location = () => screen.getByTestId("location").textContent;

test("? opens the shortcuts panel and Esc closes it", async () => {
  const user = renderShell();
  await user.keyboard("?");
  const panel = await screen.findByRole("dialog", { name: "Keyboard shortcuts" });
  expect(within(panel).getByRole("heading", { name: "Go to" })).toBeInTheDocument();
  expect(panel).toHaveTextContent("PipelineGthenP");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("/ opens search; Ctrl+K opens it even while typing in a field", async () => {
  const user = renderShell();
  await user.keyboard("/");
  expect(await screen.findByRole("dialog", { name: "Search" })).toBeInTheDocument();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

  await user.click(screen.getByRole("textbox", { name: "Notes" }));
  await user.keyboard("{Control>}k{/Control}");
  expect(await screen.findByRole("dialog", { name: "Search" })).toBeInTheDocument();
});

test.each([
  ["no", "New organization"],
  ["nc", "New contact"],
  ["nd", "New deal"],
  ["na", "Log activity"],
])("%s opens the form %s", async (keys, title) => {
  const user = renderShell();
  await user.keyboard(keys);
  expect(await screen.findByRole("dialog", { name: title })).toBeInTheDocument();
});

test("Ctrl+K does nothing while a form is open", async () => {
  const user = renderShell();
  await user.keyboard("no");
  await screen.findByRole("dialog", { name: "New organization" });
  await user.keyboard("{Control>}k{/Control}");
  expect(screen.queryByRole("dialog", { name: "Search" })).not.toBeInTheDocument();
});

test.each([
  ["go", "/organizations"],
  ["gc", "/contacts"],
  ["gd", "/deals"],
  ["gp", "/pipeline"],
])("%s goes to %s, and g h comes home", async (keys, path) => {
  const user = renderShell();
  await user.keyboard(keys);
  expect(location()).toBe(path);
  await user.keyboard("gh");
  expect(location()).toBe("/");
});

test("E, L and F run the page's actions, but not while typing in a field", async () => {
  const actions = { edit: vi.fn(), log: vi.fn(), focusSearch: vi.fn() };
  const user = renderShell(actions);
  await user.keyboard("elf");
  expect(actions.edit).toHaveBeenCalledTimes(1);
  expect(actions.log).toHaveBeenCalledTimes(1);
  expect(actions.focusSearch).toHaveBeenCalledTimes(1);

  await user.click(screen.getByRole("textbox", { name: "Notes" }));
  await user.keyboard("e");
  expect(actions.edit).toHaveBeenCalledTimes(1);
});

test("keys held with Alt, and a wrong second key, do nothing", async () => {
  const actions = { edit: vi.fn() };
  const user = renderShell(actions);
  await user.keyboard("{Alt>}e{/Alt}");
  await user.keyboard("gx");
  expect(actions.edit).not.toHaveBeenCalled();
  expect(location()).toBe("/");
});

test("a page's actions stop when the page is left", async () => {
  const actions = { edit: vi.fn() };
  const user = renderShell(actions);
  await user.keyboard("go");
  await user.keyboard("e");
  expect(actions.edit).not.toHaveBeenCalled();
});

test("single keys do nothing while a dialog is open", async () => {
  const user = renderShell();
  await user.keyboard("?");
  await screen.findByRole("dialog", { name: "Keyboard shortcuts" });
  await user.keyboard("go");
  expect(location()).toBe("/");
});

test("the rail's shortcuts button opens the panel", async () => {
  const user = renderShell();
  await user.click(screen.getByRole("button", { name: /keyboard shortcuts/i }));
  expect(await screen.findByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
});

test.each([
  ["Organization", "New organization"],
  ["Contact", "New contact"],
  ["Deal", "New deal"],
  ["Activity", "Log activity"],
])("the header's New menu opens the %s form", async (item, title) => {
  const user = renderShell();
  await user.click(screen.getByRole("button", { name: "New" }));
  await user.click(await screen.findByRole("menuitem", { name: new RegExp(item) }));
  expect(await screen.findByRole("dialog", { name: title })).toBeInTheDocument();
});

test("the header's search box opens search", async () => {
  const user = renderShell();
  await user.click(screen.getByRole("button", { name: /Search organizations/ }));
  expect(await screen.findByRole("dialog", { name: "Search" })).toBeInTheDocument();
});

test("T switches the mode, but not while typing in a field or with a dialog open", async () => {
  setTheme("light");
  const user = renderShell();
  const toggle = screen.getByRole("button", { name: "Dark mode" });

  await user.keyboard("t");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(toggle).toHaveAttribute("aria-pressed", "true");

  await user.click(screen.getByRole("textbox", { name: "Notes" }));
  await user.keyboard("t");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");

  await user.click(document.body);
  await user.keyboard("?");
  await screen.findByRole("dialog", { name: "Keyboard shortcuts" });
  await user.keyboard("t");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  setTheme("light");
});
