import { greeting, headline, headlineText } from "./headline";

test("several overdue follow-ups and money in negotiation", () => {
  const parts = headline(3, 23_900_000, 9);
  expect(headlineText(parts)).toBe(
    "Good morning. You have 3 overdue follow-ups and $239k in negotiation.",
  );
  expect(parts.filter((p) => p.alert).map((p) => p.text)).toEqual(["3 overdue follow-ups"]);
});

test("one overdue follow-up", () => {
  expect(headlineText(headline(1, 1_460_000, 14))).toBe(
    "Good afternoon. You have 1 overdue follow-up and $14.6k in negotiation.",
  );
});

test("no overdue follow-ups", () => {
  const parts = headline(0, 23_900_000, 20);
  expect(headlineText(parts)).toBe(
    "Good evening. No overdue follow-ups, and $239k in negotiation.",
  );
  expect(parts.some((p) => p.alert)).toBe(false);
});

test("no money in negotiation", () => {
  expect(headlineText(headline(2, 0, 8))).toBe(
    "Good morning. You have 2 overdue follow-ups and nothing in negotiation.",
  );
  expect(headlineText(headline(0, 0, 8))).toBe(
    "Good morning. No overdue follow-ups, and nothing in negotiation.",
  );
});

test("greeting by hour", () => {
  expect([0, 11, 12, 17, 18, 23].map(greeting)).toEqual([
    "Good morning.",
    "Good morning.",
    "Good afternoon.",
    "Good afternoon.",
    "Good evening.",
    "Good evening.",
  ]);
});
