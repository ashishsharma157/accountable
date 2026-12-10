import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { makeDashboard } from "../../test/pageHelpers";
import { StageBars } from "./StageBars";

test("one link to the pipeline per open stage, with value, expected revenue and total", () => {
  const data = makeDashboard({
    open_by_stage: [
      { stage: "new", count: 2, value_cents: 2_000_000, expected_cents: 200_000 },
      { stage: "proposal", count: 1, value_cents: 50_000, expected_cents: 25_000 },
    ],
  });
  render(
    <MemoryRouter>
      <StageBars data={data} />
    </MemoryRouter>,
  );
  const fig = screen.getByRole("figure", { name: "Open pipeline by stage" });
  const links = within(fig).getAllByRole("link");
  expect(links).toHaveLength(2);
  expect(links[0]).toHaveAttribute("href", "/pipeline");
  expect(links[0]).toHaveTextContent("New$20kexp. $2k");
  expect(links[1]).toHaveTextContent("Proposal$500exp. $250");
  expect(within(fig).getByText(/total \$20,500 USD/)).toBeInTheDocument();
});

test("an empty pipeline has no bars and a zero total", () => {
  render(
    <MemoryRouter>
      <StageBars data={makeDashboard({ open_by_stage: [] })} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.getByText(/total \$0 USD/)).toBeInTheDocument();
});
