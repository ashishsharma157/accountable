import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import App from "./App";

test("renders the app on the dashboard", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => new Promise(() => {})),
  );
  render(<App />);
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  vi.unstubAllGlobals();
});
