import { isOpenStage, type Stage } from "./stages";

/** BR-7: late when open and the close date is before today. Mirrors rules.is_late. */
export function isLate(stage: Stage, closeDate: string | null | undefined, today: string): boolean {
  return isOpenStage(stage) && !!closeDate && closeDate.slice(0, 10) < today;
}
