import { centsToInput, formatMoney, formatMoneyShort, parseDollars } from "./money";

test("full amounts, cents only when present", () => {
  expect(formatMoney(1_250_000)).toBe("$12,500");
  expect(formatMoney(1_250_050)).toBe("$12,500.50");
  expect(formatMoney(0)).toBe("$0");
  expect(formatMoney(123_456_789_00)).toBe("$123,456,789");
});

test("short amounts for the dashboard, with the full amount for tooltips", () => {
  expect(formatMoneyShort(124_000_000)).toBe("$1.24M");
  expect(formatMoneyShort(116_800_000)).toBe("$1.17M");
  expect(formatMoneyShort(100_000_000)).toBe("$1M");
  expect(formatMoneyShort(23_900_000)).toBe("$239k");
  expect(formatMoneyShort(1_460_000)).toBe("$14.6k");
  expect(formatMoneyShort(200_000)).toBe("$2k");
  expect(formatMoneyShort(85_000)).toBe("$850");
  expect(formatMoney(124_000_000)).toBe("$1,240,000");
});

test("parses dollars typed in a form", () => {
  expect(parseDollars("12,500")).toBe(1_250_000);
  expect(parseDollars("$12500.5")).toBe(1_250_050);
  expect(parseDollars("0.01")).toBe(1);
  expect(parseDollars("12.345")).toBeNull();
  expect(parseDollars("-5")).toBeNull();
  expect(parseDollars("abc")).toBeNull();
  expect(centsToInput(1_250_050)).toBe("12500.50");
  expect(centsToInput(1_250_000)).toBe("12500");
});
