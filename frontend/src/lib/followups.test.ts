import type { Activity } from "../api/types";
import { followUpLabel } from "./dates";
import { tabCounts, tabItems } from "./followups";

let id = 1;
const fu = (date: string, at = "2026-11-01T09:00:00"): Activity =>
  ({
    id: id++,
    type: "call",
    description: `Due ${date}`,
    occurred_at: at,
    contact_id: 1,
    contact_name: "A",
    deal_id: null,
    deal_name: null,
    deal_stage: null,
    follow_up_date: date,
    done: false,
    from_stage: null,
    to_stage: null,
  }) as unknown as Activity;

const groups = {
  overdue: { count: 7, items: [fu("2026-12-05"), fu("2026-12-01"), fu("2026-12-03")] },
  today: {
    count: 2,
    items: [fu("2026-12-08", "2026-12-02T10:00:00"), fu("2026-12-08", "2026-11-20T10:00:00")],
  },
  upcoming: { count: 1, items: [fu("2026-12-20"), fu("2026-12-10")] },
};

test("tab counts come from the server's counts", () => {
  expect(tabCounts(groups)).toEqual({ all: 10, overdue: 7, today: 2, upcoming: 1 });
});

test("All lists overdue, then today, then upcoming, oldest first within each", () => {
  expect(tabItems(groups, "all").map((a) => a.follow_up_date)).toEqual([
    "2026-12-01",
    "2026-12-03",
    "2026-12-05",
    "2026-12-08",
    "2026-12-08",
    "2026-12-10",
    "2026-12-20",
  ]);
  const today = tabItems(groups, "all").filter((a) => a.follow_up_date === "2026-12-08");
  expect(today.map((a) => a.occurred_at)).toEqual(["2026-11-20T10:00:00", "2026-12-02T10:00:00"]);
  expect(tabItems(groups, "overdue").map((a) => a.follow_up_date)).toEqual([
    "2026-12-01",
    "2026-12-03",
    "2026-12-05",
  ]);
});

test("the follow-up badge text", () => {
  expect(followUpLabel("2026-12-02", "2026-12-08")).toBe("6 days overdue");
  expect(followUpLabel("2026-12-07", "2026-12-08")).toBe("1 day overdue");
  expect(followUpLabel("2026-12-08", "2026-12-08")).toBe("Today");
  expect(followUpLabel("2026-12-14", "2026-12-08")).toBe("14 Dec");
});
