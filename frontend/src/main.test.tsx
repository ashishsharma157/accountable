import { screen } from "@testing-library/react";
import { vi } from "vitest";

vi.mock("./App", () => ({ default: () => <p>The app</p> }));

test("the app is mounted into #root", async () => {
  const root = document.createElement("div");
  root.id = "root";
  document.body.append(root);
  await import("./main");
  expect(await screen.findByText("The app")).toBeInTheDocument();
  expect(root).toContainElement(screen.getByText("The app"));
});
