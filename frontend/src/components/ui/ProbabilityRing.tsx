/** The percentage inside a ring in the stage colour (R-PIPE-3). */
export function ProbabilityRing({
  value,
  color,
  size = 34,
}: {
  value: number;
  color: string;
  size?: number;
}) {
  const r = 13;
  const c = 2 * Math.PI * r;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 34 34"
      role="img"
      aria-label={`${value}% probability`}
      style={{ flex: "none" }}
    >
      <circle cx="17" cy="17" r={r} fill="none" stroke="var(--line)" strokeWidth="4" />
      <circle
        cx="17"
        cy="17"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray={`${(c * value) / 100} ${c}`}
        transform="rotate(-90 17 17)"
      />
      <text
        x="17"
        y="20.5"
        textAnchor="middle"
        style={{ font: "600 9px var(--font-mono)", fill: "var(--ink)" }}
      >
        {value}
      </text>
    </svg>
  );
}
