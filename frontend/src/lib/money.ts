/** Money is held as integer cents and always shown in US dollars (spec §9.4). */

const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

/** "$12,500", or "$12,500.50" when there are cents. */
export function formatMoney(c: number): string {
  return c % 100 === 0 ? whole.format(c / 100) : cents.format(c / 100);
}

function trim(n: number, digits: number): string {
  return n.toFixed(digits).replace(/\.?0+$/, "");
}

/** Dashboard figures: "$1.24M", "$239k", "$14.6k", "$850". */
export function formatMoneyShort(c: number): string {
  const d = c / 100;
  const sign = d < 0 ? "-" : "";
  const a = Math.abs(d);
  if (a >= 1_000_000) return `${sign}$${trim(a / 1_000_000, 2)}M`;
  if (a >= 100_000) return `${sign}$${Math.round(a / 1000)}k`;
  if (a >= 1_000) return `${sign}$${trim(a / 1000, 1)}k`;
  return `${sign}$${Math.round(a)}`;
}

/** "12,500.5" or "12500.50" → 1250050 cents; null when not a valid amount. */
export function parseDollars(input: string): number | null {
  const s = input.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [w, f = ""] = s.split(".");
  return Number(w) * 100 + Number((f + "00").slice(0, 2));
}

/** Cents to the text in a value field: 1250050 → "12500.50", 1250000 → "12500". */
export function centsToInput(c: number | null | undefined): string {
  if (c == null) return "";
  return c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2);
}
