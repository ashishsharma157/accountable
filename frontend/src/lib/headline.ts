import { formatMoneyShort } from "./money";

/** A piece of the headline sentence; `alert` pieces are set in Raspberry (R-DASH-1). */
export interface HeadlinePart {
  text: string;
  alert?: boolean;
}

export function greeting(hour: number): string {
  if (hour < 12) return "Good morning.";
  if (hour < 18) return "Good afternoon.";
  return "Good evening.";
}

/** "Good morning. You have 3 overdue follow-ups and $239k in negotiation." and its variants. */
export function headline(overdue: number, negotiationCents: number, hour: number): HeadlinePart[] {
  const money =
    negotiationCents > 0
      ? `${formatMoneyShort(negotiationCents)} in negotiation`
      : "nothing in negotiation";
  const parts: HeadlinePart[] = [{ text: `${greeting(hour)} ` }];
  if (overdue === 0) {
    parts.push({ text: `No overdue follow-ups, and ${money}.` });
  } else {
    parts.push({ text: "You have " });
    parts.push({ text: `${overdue} overdue follow-up${overdue === 1 ? "" : "s"}`, alert: true });
    parts.push({ text: ` and ${money}.` });
  }
  return parts;
}

export function headlineText(parts: HeadlinePart[]): string {
  return parts.map((p) => p.text).join("");
}
