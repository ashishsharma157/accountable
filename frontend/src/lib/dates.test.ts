import {
  daysBetween,
  followUpLabel,
  formatDate,
  formatWhen,
  parseISODate,
  relativeDay,
} from "./dates";

test("formats dates as 8 Dec 2026", () => {
  expect(formatDate("2026-12-08")).toBe("8 Dec 2026");
  expect(formatDate(null)).toBe("");
});

test("YYYY-MM-DD is read as a local date", () => {
  const d = parseISODate("2026-12-01");
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 11, 1, 0]);
});

test("Today, Tomorrow and overdue wording", () => {
  const today = "2026-12-08";
  expect(relativeDay("2026-12-08", today)).toBe("Today");
  expect(relativeDay("2026-12-09", today)).toBe("Tomorrow");
  expect(relativeDay("2026-12-20", today)).toBe("20 Dec 2026");
  expect(followUpLabel("2026-12-05", today)).toBe("3 days overdue");
  expect(followUpLabel("2026-12-07", today)).toBe("1 day overdue");
  expect(followUpLabel("2026-12-08", today)).toBe("Today");
  expect(followUpLabel("2026-12-14", today)).toBe("14 Dec");
});

test("day counts cross month and year edges", () => {
  expect(daysBetween("2026-11-30", "2026-12-01")).toBe(1);
  expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  expect(daysBetween("2026-03-01", "2026-02-28")).toBe(-1);
});

test("activity times", () => {
  expect(formatWhen("2026-12-08T09:42:00", "2026-12-08")).toBe("Today, 9:42");
  expect(formatWhen("2026-12-03T16:05:00", "2026-12-08")).toBe("3 Dec, 16:05");
  expect(formatWhen("2025-12-03T16:05:00", "2026-12-08")).toBe("3 Dec 2025, 16:05");
});
