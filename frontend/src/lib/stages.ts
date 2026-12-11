export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";

export interface StageInfo {
  key: Stage;
  label: string;
  open: boolean;
  defaultProbability: number;
  /** fill colour for dots, bars, rings */
  color: string;
  /** colour when used as text on light backgrounds */
  text: string;
  /** 15% tint for pills and pale bars */
  tint: string;
}

/** Spec §2.2 and decision 1: the fixed stages in order, with their colours. */
export const STAGES: StageInfo[] = [
  {
    key: "new",
    label: "New",
    open: true,
    defaultProbability: 10,
    color: "var(--cerulean)",
    text: "var(--cerulean-text)",
    tint: "var(--cerulean-tint)",
  },
  {
    key: "qualified",
    label: "Qualified",
    open: true,
    defaultProbability: 25,
    color: "var(--sea)",
    text: "var(--sea-text)",
    tint: "var(--sea-tint)",
  },
  {
    key: "proposal",
    label: "Proposal",
    open: true,
    defaultProbability: 50,
    color: "var(--marigold)",
    text: "var(--marigold-text)",
    tint: "var(--marigold-tint)",
  },
  {
    key: "negotiation",
    label: "Negotiation",
    open: true,
    defaultProbability: 75,
    color: "var(--coral)",
    text: "var(--coral-text)",
    tint: "var(--coral-tint)",
  },
  {
    key: "won",
    label: "Won",
    open: false,
    defaultProbability: 100,
    color: "var(--stage-won)",
    text: "var(--sea-text)",
    tint: "var(--sea-tint)",
  },
  {
    key: "lost",
    label: "Lost",
    open: false,
    defaultProbability: 0,
    color: "var(--raspberry)",
    text: "var(--raspberry-text)",
    tint: "var(--raspberry-tint)",
  },
];

export const STAGE_KEYS = STAGES.map((s) => s.key);
export const OPEN_STAGES = STAGES.filter((s) => s.open).map((s) => s.key);

const byKey = Object.fromEntries(STAGES.map((s) => [s.key, s])) as Record<Stage, StageInfo>;

export function stageInfo(stage: Stage): StageInfo {
  return byKey[stage];
}

export function stageLabel(stage: Stage): string {
  return byKey[stage]?.label ?? stage;
}

export function isOpenStage(stage: Stage): boolean {
  return byKey[stage]?.open ?? false;
}
