import { stageInfo, type Stage } from "./stages";

/** BR-1: the stage's default probability of close. */
export function defaultProbability(stage: Stage): number {
  return stageInfo(stage).defaultProbability;
}

/** BR-2 in the form: a stage change resets to the default unless the user then edits it. */
export function probabilityAfterStageChange(newStage: Stage): number {
  return defaultProbability(newStage);
}
