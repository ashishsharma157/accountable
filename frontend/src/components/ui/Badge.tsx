import type { ReactNode } from "react";
import { stageInfo, type Stage } from "../../lib/stages";
import type { Status } from "../../api/types";
import s from "./ui.module.css";

export type Tone = "sea" | "marigold" | "coral" | "cerulean" | "raspberry" | "neutral";

const TONES: Record<Tone, { bg: string; fg: string }> = {
  sea: { bg: "var(--sea-tint)", fg: "var(--sea-text)" },
  marigold: { bg: "var(--marigold-tint)", fg: "var(--marigold-text)" },
  coral: { bg: "var(--coral-tint)", fg: "var(--coral-text)" },
  cerulean: { bg: "var(--cerulean-tint)", fg: "var(--cerulean-text)" },
  raspberry: { bg: "var(--raspberry-tint)", fg: "var(--raspberry-text)" },
  neutral: { bg: "var(--neutral-tint)", fg: "var(--ink-muted)" },
};

export function Badge({
  tone = "neutral",
  children,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  title?: string;
}) {
  const t = TONES[tone];
  return (
    <span className={s.badge} style={{ background: t.bg, color: t.fg }} title={title}>
      {children}
    </span>
  );
}

export function Dot({ color }: { color: string }) {
  return <span className={s.dot} style={{ background: color }} aria-hidden="true" />;
}

export function StageBadge({ stage }: { stage: Stage }) {
  const info = stageInfo(stage);
  return (
    <span className={s.badge} style={{ background: info.tint, color: info.text }}>
      <Dot color={info.color} />
      {info.label}
    </span>
  );
}

const STATUS: Record<Status, { label: string; tone: Tone }> = {
  lead: { label: "Lead", tone: "cerulean" },
  qualified: { label: "Qualified", tone: "marigold" },
  customer: { label: "Customer", tone: "sea" },
};

export function StatusBadge({ status }: { status: Status }) {
  const st = STATUS[status];
  return <Badge tone={st.tone}>{st.label}</Badge>;
}

export function statusLabel(status: Status) {
  return STATUS[status].label;
}
