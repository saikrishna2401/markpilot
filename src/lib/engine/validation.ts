import {
  fromMarkScaled,
  hasAtMostDecimals,
  isOnGrid,
  toMarkScaled,
} from "./math";
import {
  getEffectiveRawWrittenStep,
  getEffectiveStep,
  getMaxMidTotal,
  type RuleConfig,
} from "./rules";
import { type KnownMidMarks, type MidMarks, ValidationError } from "./types";

function assertFiniteNumber(value: unknown, field: string, message: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ValidationError(field, message);
  }
  return value;
}

export function validateWrittenExam(
  value: unknown,
  field: string,
  rules: RuleConfig,
  wholeMarksOnly: boolean,
): number {
  const num = assertFiniteNumber(
    value,
    field,
    `Written exam marks must be between 0 and ${rules.maxWrittenExam}.`,
  );

  if (num < 0 || num > rules.maxWrittenExam) {
    throw new ValidationError(
      field,
      `Written exam marks must be between 0 and ${rules.maxWrittenExam}.`,
    );
  }

  const rawStep = getEffectiveRawWrittenStep(rules, wholeMarksOnly);
  if (!isOnGrid(num, rawStep)) {
    throw new ValidationError(
      field,
      `Enter written exam marks in increments of ${rawStep}.`,
    );
  }

  return fromMarkScaled(toMarkScaled(num));
}

export function validateAssignment(
  value: unknown,
  field: string,
  rules: RuleConfig,
  wholeMarksOnly: boolean,
): number {
  const num = assertFiniteNumber(
    value,
    field,
    `Enter assignment marks from 0 to ${rules.maxAssignment}.`,
  );

  if (num < 0 || num > rules.maxAssignment) {
    throw new ValidationError(
      field,
      `Enter assignment marks from 0 to ${rules.maxAssignment}.`,
    );
  }

  const step = getEffectiveStep(rules, wholeMarksOnly);
  if (!isOnGrid(num, step)) {
    throw new ValidationError(
      field,
      wholeMarksOnly ? "Use whole marks in whole-marks mode." : "Use whole or half marks.",
    );
  }

  return fromMarkScaled(toMarkScaled(num));
}

export function validateQuiz(
  value: unknown,
  field: string,
  rules: RuleConfig,
  wholeMarksOnly: boolean,
): number {
  const num = assertFiniteNumber(
    value,
    field,
    `Enter quiz marks from 0 to ${rules.maxQuiz}.`,
  );

  if (num < 0 || num > rules.maxQuiz) {
    throw new ValidationError(field, `Enter quiz marks from 0 to ${rules.maxQuiz}.`);
  }

  const step = getEffectiveStep(rules, wholeMarksOnly);
  if (!isOnGrid(num, step)) {
    throw new ValidationError(
      field,
      wholeMarksOnly ? "Use whole marks in whole-marks mode." : "Use whole or half marks.",
    );
  }

  return fromMarkScaled(toMarkScaled(num));
}

export function validateMidMarks(
  marks: MidMarks,
  prefix: string,
  rules: RuleConfig,
  wholeMarksOnly: boolean,
): MidMarks {
  if (!marks || typeof marks !== "object") {
    throw new ValidationError(prefix, "Enter valid marks for all three components.");
  }

  return {
    writtenExam: validateWrittenExam(
      marks.writtenExam,
      `${prefix}.writtenExam`,
      rules,
      wholeMarksOnly,
    ),
    assignment: validateAssignment(
      marks.assignment,
      `${prefix}.assignment`,
      rules,
      wholeMarksOnly,
    ),
    quiz: validateQuiz(marks.quiz, `${prefix}.quiz`, rules, wholeMarksOnly),
  };
}

export function validateKnownMidMarks(
  marks: KnownMidMarks | undefined,
  prefix: string,
  rules: RuleConfig,
  wholeMarksOnly: boolean,
): KnownMidMarks {
  if (!marks) return {};
  const result: KnownMidMarks = {};

  if (marks.writtenExam !== undefined) {
    result.writtenExam = validateWrittenExam(
      marks.writtenExam,
      `${prefix}.writtenExam`,
      rules,
      wholeMarksOnly,
    );
  }
  if (marks.assignment !== undefined) {
    result.assignment = validateAssignment(
      marks.assignment,
      `${prefix}.assignment`,
      rules,
      wholeMarksOnly,
    );
  }
  if (marks.quiz !== undefined) {
    result.quiz = validateQuiz(marks.quiz, `${prefix}.quiz`, rules, wholeMarksOnly);
  }

  return result;
}

export function validateTarget(value: unknown, field: string, rules: RuleConfig): number {
  const maxTotal = getMaxMidTotal(rules);
  const num = assertFiniteNumber(
    value,
    field,
    `Enter a target between 0 and ${maxTotal}.`,
  );

  if (num < 0 || num > maxTotal) {
    throw new ValidationError(field, `Enter a target between 0 and ${maxTotal}.`);
  }

  if (!hasAtMostDecimals(num, rules.targetMaxDecimals)) {
    throw new ValidationError(
      field,
      `Use at most ${rules.targetMaxDecimals} decimal places for the target.`,
    );
  }

  return num;
}

export function validateOptionalMaxTotal(
  value: number | undefined,
  field: string,
  rules: RuleConfig,
): number | undefined {
  if (value === undefined) return undefined;
  const maxTotal = getMaxMidTotal(rules);
  const num = assertFiniteNumber(
    value,
    field,
    `Enter a maximum between 0 and ${maxTotal}.`,
  );
  if (num < 0 || num > maxTotal) {
    throw new ValidationError(field, `Enter a maximum between 0 and ${maxTotal}.`);
  }
  return num;
}

export function validateOptionalMaxWrittenExam(
  value: number | undefined,
  field: string,
  rules: RuleConfig,
): number | undefined {
  if (value === undefined) return undefined;
  const num = assertFiniteNumber(
    value,
    field,
    `Written exam maximum must be between 0 and ${rules.maxWrittenExam}.`,
  );
  if (num < 0 || num > rules.maxWrittenExam) {
    throw new ValidationError(
      field,
      `Written exam maximum must be between 0 and ${rules.maxWrittenExam}.`,
    );
  }
  return num;
}
