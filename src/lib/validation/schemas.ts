import { z } from "zod";
import {
  DEFAULT_RULES,
  hasAtMostDecimals,
  isOnGrid,
  parseStrictDecimal,
} from "@/lib/engine";

/** Parse an optional numeric string where blank means null (not entered), never zero. */
export function parseOptionalMarkField(raw: string): number | null | "invalid" {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const parsed = parseStrictDecimal(trimmed);
  return parsed === null ? "invalid" : parsed;
}

export function buildWrittenExamSchema(_wholeMarksOnly = false) {
  return z
    .number({ invalid_type_error: "Written exam marks must be between 0 and 30." })
    .refine((v) => Number.isFinite(v), "Written exam marks must be between 0 and 30.")
    .refine(
      (v) => v >= 0 && v <= DEFAULT_RULES.maxWrittenExam,
      `Written exam marks must be between 0 and ${DEFAULT_RULES.maxWrittenExam}.`,
    )
    .refine((v) => isOnGrid(v, 1), "Use whole raw written exam marks.");
}

export function buildAssignmentSchema(wholeMarksOnly = false) {
  return z
    .number({ invalid_type_error: "Enter assignment marks from 0 to 5." })
    .refine((v) => Number.isFinite(v), "Enter assignment marks from 0 to 5.")
    .refine(
      (v) => v >= 0 && v <= DEFAULT_RULES.maxAssignment,
      `Enter assignment marks from 0 to ${DEFAULT_RULES.maxAssignment}.`,
    )
    .refine(
      (v) => isOnGrid(v, wholeMarksOnly ? 1 : DEFAULT_RULES.componentStep),
      wholeMarksOnly ? "Use whole marks in whole-marks mode." : "Use whole or half marks.",
    );
}

export function buildQuizSchema(wholeMarksOnly = false) {
  return z
    .number({ invalid_type_error: "Enter quiz marks from 0 to 10." })
    .refine((v) => Number.isFinite(v), "Enter quiz marks from 0 to 10.")
    .refine(
      (v) => v >= 0 && v <= DEFAULT_RULES.maxQuiz,
      `Enter quiz marks from 0 to ${DEFAULT_RULES.maxQuiz}.`,
    )
    .refine(
      (v) => isOnGrid(v, wholeMarksOnly ? 1 : DEFAULT_RULES.componentStep),
      wholeMarksOnly ? "Use whole marks in whole-marks mode." : "Use whole or half marks.",
    );
}

export const targetScoreSchema = z
  .number({ invalid_type_error: "Enter a target between 0 and 30." })
  .refine((v) => Number.isFinite(v), "Enter a target between 0 and 30.")
  .refine((v) => v >= 0 && v <= 30, "Enter a target between 0 and 30.")
  .refine(
    (v) => hasAtMostDecimals(v, DEFAULT_RULES.targetMaxDecimals),
    "Use at most 2 decimal places for the target.",
  );

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a subject name.")
    .max(120, "Subject name must be 120 characters or fewer."),
  targetScore: targetScoreSchema,
  notes: z.string().trim().max(1000, "Notes must be 1,000 characters or fewer.").optional().default(""),
});

export const bulkSubjectsSchema = z.object({
  lines: z.string().trim().min(1, "Enter at least one subject name."),
  targetScore: targetScoreSchema,
});
