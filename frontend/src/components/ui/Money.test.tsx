import { render, screen } from "@testing-library/react";
import { Money } from "./Money";

test("money shows the full amount", () => {
  render(<Money cents={123_456} />);
  expect(screen.getByText("$1,234.56")).not.toHaveAttribute("title");
});

test("short money abbreviates and gives the full amount as a title", () => {
  render(<Money cents={124_000_000} short usd />);
  const el = screen.getByTitle("$1,240,000 USD");
  expect(el).toHaveTextContent("$1.24M USD");
});
