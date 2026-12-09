/** Dates are ISO strings. YYYY-MM-DD is read as a local date, never as UTC (risk 6). */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Datetimes from the API are local time with no zone ("2026-12-08T09:42:00"). */
export function parseISODateTime(iso: string): Date {
  const [date, time = "00:00:00"] = iso.split("T");
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm, ss] = time.split(":").map((x) => parseInt(x, 10));
  return new Date(y, m - 1, d, hh || 0, mm || 0, ss || 0);
}

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function toISODateTime(d: Date): string {
  return `${toISODate(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:00`;
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

/** Whole days from a to b (both YYYY-MM-DD). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseISODate(b).getTime() - parseISODate(a).getTime()) / 86_400_000);
}

/** "8 Dec 2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "28 Nov" */
export function formatDayMonth(iso: string): string {
  const d = parseISODate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function monthLabel(yyyyMm: string): string {
  return MONTHS[Number(yyyyMm.slice(5, 7)) - 1];
}

/** "Today", "Tomorrow", "Yesterday", or "8 Dec 2026". */
export function relativeDay(iso: string, today: string = todayISO()): string {
  const n = daysBetween(today, iso);
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  if (n === -1) return "Yesterday";
  return formatDate(iso);
}

/** Follow-up badge text: "3 days overdue", "1 day overdue", "Today", "Tomorrow" or "10 Dec". */
export function followUpLabel(iso: string, today: string = todayISO()): string {
  const n = daysBetween(today, iso);
  if (n < 0) return `${-n} ${n === -1 ? "day" : "days"} overdue`;
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  return formatDayMonth(iso);
}

/** "Today, 9:42", "3 Dec, 16:05", or "3 Dec 2025, 16:05" for other years. */
export function formatWhen(isoDateTime: string, today: string = todayISO()): string {
  const d = parseISODateTime(isoDateTime);
  const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  const day = toISODate(d);
  if (day === today) return `Today, ${time}`;
  if (daysBetween(day, today) === 1) return `Yesterday, ${time}`;
  const sameYear = d.getFullYear() === parseISODate(today).getFullYear();
  return `${sameYear ? formatDayMonth(day) : formatDate(day)}, ${time}`;
}

export function monthName(iso: string): string {
  return MONTHS[parseISODate(iso).getMonth()];
}
