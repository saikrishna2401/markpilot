export {
  convertWrittenExam,
  DEFAULT_RULES,
  ENGINE_VERSION,
  getConvertedExamMax,
  getEffectiveRawWrittenStep,
  getEffectiveStep,
  getMaxMidTotal,
  validateRuleConfig,
  type RuleConfig,
} from "./rules";

export {
  FINAL_SCALE,
  MARK_SCALE,
  WEIGHT_SCALE,
  convertWrittenExamScaled,
  formatFinalScaled,
  formatMark,
  formatScore,
  hasAtMostDecimals,
  isOnGrid,
  parseStrictDecimal,
} from "./math";

export {
  enumerateComponentBreakdowns,
  paginateBreakdowns,
  selectCuratedBreakdowns,
  SORT_DESCRIPTIONS,
  sortBreakdowns,
} from "./combinations";

export {
  closedFormRequiredMid2,
  computeFinalFromTotals,
  computeFinalScore,
  computeMidTotal,
  solveKnownMid1,
  solveTargetOnly,
} from "./solver";

export {
  ValidationError,
  type AchievabilityStatus,
  type CombinationSort,
  type ComponentBreakdown,
  type ExplanationStep,
  type FinalScoreResult,
  type HigherMidLabel,
  type KnownMid1Result,
  type KnownMidMarks,
  type MidMarks,
  type PaginatedCombinations,
  type PairCategory,
  type PlanningMode,
  type SolveKnownMid1Input,
  type SolveTargetOnlyInput,
  type TargetOnlyConstraints,
  type TargetOnlyPair,
  type TargetOnlyResult,
  type TargetOnlyStatus,
} from "./types";
