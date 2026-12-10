import type { ReactNode } from "react";
import s from "./ui.module.css";

export interface ChipOption<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
}

/** A row of toggle buttons; the active one is Midnight (§9.3). */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: ChipOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className={s.tabs}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={s.chip}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined && (
            <span className={s.count}>{o.count.toLocaleString("en-US")}</span>
          )}
        </button>
      ))}
    </div>
  );
}
