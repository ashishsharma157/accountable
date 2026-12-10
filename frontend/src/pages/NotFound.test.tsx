import { screen } from "@testing-library/react";
import { mockApi, renderApp } from "../test/pageHelpers";

test("an unknown address shows Not found with a way back to the dashboard", () => {
  mockApi({});
  renderApp("/no-such-page");
  expect(screen.getByRole("heading", { level: 1, name: "Not found" })).toBeInTheDocument();
  expect(screen.getByText("This page doesn't exist, or it was deleted.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
});
