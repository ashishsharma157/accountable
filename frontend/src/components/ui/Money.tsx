import { formatMoney, formatMoneyShort } from "../../lib/money";

/** Money in mono. `short` abbreviates ($1.24M) and puts the full amount in a tooltip. */
export function Money({
  cents,
  short,
  usd,
  className,
}: {
  cents: number;
  short?: boolean;
  usd?: boolean;
  className?: string;
}) {
  const full = formatMoney(cents);
  return (
    <span
      className={["mono", className].filter(Boolean).join(" ")}
      title={short ? `${full} USD` : undefined}
    >
      {short ? formatMoneyShort(cents) : full}
      {usd && <small className="usd"> USD</small>}
    </span>
  );
}
