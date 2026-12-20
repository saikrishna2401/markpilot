export const ENGINE_VERSION = "2.0.0";

export interface RuleConfig {
  /** Maximum raw written exam marks (entered by the student). */
  maxWrittenExam: number;
  /** Divisor used to convert raw written exam marks to their mid-total contribution. */
  examDivisor: number;
  /** Maximum assignment marks. */
  maxAssignment: number;
  /** Maximum quiz marks. */
  maxQuiz: number;
  /** Weight applied to the higher mid total (must sum with worstWeight to 1). */
  bestWeight: number;
  /** Weight applied to the lower mid total. */
  worstWeight: number;
  /** Default increment for assignment, quiz, and converted written exam marks. */
  componentStep: number;
  /** Minimum required Mid-2 total at or above which a target is labelled "high effort". */
  highEffortThreshold: number;
  /** Maximum decimal places accepted for target scores. */
  targetMaxDecimals: number;
}

export const DEFAULT_RULES: Readonly<RuleConfig> = Object.freeze({
  maxWrittenExam: 30,
  examDivisor: 2,
  maxAssignment: 5,
  maxQuiz: 10,
  bestWeight: 0.8,
  worstWeight: 0.2,
  componentStep: 0.5,
  highEffortThreshold: 27,
  targetMaxDecimals: 2,
});

export function getConvertedExamMax(rules: RuleConfig): number {
  return Math.ceil(rules.maxWrittenExam / rules.examDivisor);
}

/**
 * Convert a raw written exam mark (0–30) to its mid-total contribution (0–15).
 * Odd written marks round UP to the next whole number: Math.ceil(raw / examDivisor).
 */
export function convertWrittenExam(
  rawWrittenExam: number,
  rules: RuleConfig = DEFAULT_RULES,
): number {
  return Math.ceil(rawWrittenExam / rules.examDivisor);
}

export function getMaxMidTotal(rules: RuleConfig): number {
  return getConvertedExamMax(rules) + rules.maxAssignment + rules.maxQuiz;
}

export function getEffectiveStep(rules: RuleConfig, wholeMarksOnly: boolean): number {
  return wholeMarksOnly ? 1 : rules.componentStep;
}

/**
 * Raw written exam marks are always whole integers (0–30). Because conversion uses
 * Math.ceil(raw / 2), every integer written mark already produces a whole converted value.
 */
export function getEffectiveRawWrittenStep(_rules: RuleConfig, _wholeMarksOnly: boolean): number {
  return 1;
}

export function validateRuleConfig(rules: RuleConfig): void {
  if (rules.maxWrittenExam <= 0 || !Number.isFinite(rules.maxWrittenExam)) {
    throw new Error("RuleConfig.maxWrittenExam must be a positive finite number.");
  }
  if (rules.examDivisor <= 0 || !Number.isFinite(rules.examDivisor)) {
    throw new Error("RuleConfig.examDivisor must be a positive finite number.");
  }
  if (rules.maxAssignment < 0 || !Number.isFinite(rules.maxAssignment)) {
    throw new Error("RuleConfig.maxAssignment must be a non-negative finite number.");
  }
  if (rules.maxQuiz < 0 || !Number.isFinite(rules.maxQuiz)) {
    throw new Error("RuleConfig.maxQuiz must be a non-negative finite number.");
  }
  const weightSum = Math.round((rules.bestWeight + rules.worstWeight) * 10000);
  if (
    rules.bestWeight < 0 ||
    rules.worstWeight < 0 ||
    rules.bestWeight < rules.worstWeight ||
    weightSum !== 10000
  ) {
    throw new Error(
      "RuleConfig weights must be non-negative, bestWeight >= worstWeight, and sum to 1.",
    );
  }
  if (rules.componentStep <= 0 || !Number.isFinite(rules.componentStep)) {
    throw new Error("RuleConfig.componentStep must be a positive finite number.");
  }
}
