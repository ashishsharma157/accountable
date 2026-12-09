import { isLate } from "./late";

const today = "2026-11-30";

test("same boundary cases as BR-7", () => {
  expect(isLate("proposal", "2026-11-29", today)).toBe(true);
  expect(isLate("proposal", "2026-11-30", today)).toBe(false);
  expect(isLate("new", null, today)).toBe(false);
  expect(isLate("won", "2026-01-01", today)).toBe(false);
  expect(isLate("lost", "2026-01-01", today)).toBe(false);
});
