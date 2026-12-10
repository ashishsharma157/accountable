import { render, screen, within } from "@testing-library/react";
import { makeDashboard } from "../../test/pageHelpers";
import { Funnel } from "./Funnel";

const title = "Sales funnel: value that reached each stage";

test("labels each stage with its value, deals and share of the stage before", () => {
  render(<Funnel data={makeDashboard()} />);
  const fig = screen.getByRole("figure", { name: title });
  expect(within(fig).getByTestId("conversion")).toHaveTextContent("30%");
  expect(within(fig).getByText("10 deals")).toBeInTheDocument();
  expect(within(fig).getByText("8 deals · 80% of New")).toBeInTheDocument();
  expect(within(fig).getByText("1 deal · 75% of Negotiation")).toBeInTheDocument();
  expect(within(within(fig).getByRole("table", { name: title })).getAllByRole("row")).toHaveLength(
    6,
  );
});

test("has no conversion or shares when nothing entered the funnel", () => {
  const data = makeDashboard({
    funnel: [
      { stage: "new", count: 0, value_cents: 0 },
      { stage: "won", count: 0, value_cents: 0 },
    ],
  });
  render(<Funnel data={data} />);
  const fig = screen.getByRole("figure", { name: title });
  expect(within(fig).queryByTestId("conversion")).toBeNull();
  expect(within(fig).getAllByText("0 deals")).toHaveLength(2);
});
