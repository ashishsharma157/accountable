import { formatDate } from "../../lib/dates";
import { Badge } from "./Badge";

/** R-DEAL-2: a late deal shows a "Late" badge and its close date in dark Raspberry. */
export function CloseDate({ date, late }: { date: string | null; late: boolean }) {
  if (!date) return <span className="muted">No date</span>;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}>
      <span
        className="mono"
        style={{
          fontSize: 13,
          color: late ? "var(--raspberry-text)" : undefined,
          fontWeight: late ? 600 : undefined,
        }}
      >
        {formatDate(date)}
      </span>
      {late && <Badge tone="raspberry">Late</Badge>}
    </span>
  );
}
