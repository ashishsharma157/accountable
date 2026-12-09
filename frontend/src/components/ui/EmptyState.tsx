import type { ReactNode } from "react";
import s from "./ui.module.css";

export function EmptyState({ line, children }: { line: string; children?: ReactNode }) {
  return (
    <div className={s.empty}>
      <p className={s.emptyLine}>{line}</p>
      {children}
    </div>
  );
}
