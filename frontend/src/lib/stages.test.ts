import { defaultProbability } from "./probability";
import { OPEN_STAGES, STAGE_KEYS, stageLabel } from "./stages";

test("the six stages in order", () => {
  expect(STAGE_KEYS).toEqual(["new", "qualified", "proposal", "negotiation", "won", "lost"]);
  expect(OPEN_STAGES).toEqual(["new", "qualified", "proposal", "negotiation"]);
  expect(stageLabel("negotiation")).toBe("Negotiation");
});

test("default probabilities", () => {
  expect(STAGE_KEYS.map(defaultProbability)).toEqual([10, 25, 50, 75, 100, 0]);
});
