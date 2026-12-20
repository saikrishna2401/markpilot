import { convertWrittenExamScaled, fromMarkScaled, toMarkScaled } from "./math";
import {
  getConvertedExamMax,
  getEffectiveRawWrittenStep,
  getEffectiveStep,
  type RuleConfig,
} from "./rules";
import {
  type CombinationSort,
  type ComponentBreakdown,
  type KnownMidMarks,
  type PaginatedCombinations,
} from "./types";

export const SORT_DESCRIPTIONS: Record<CombinationSort, string> = {
  "lower-written": "Sorted by lowest written exam marks first, then balanced remaining marks.",
  balanced: "Sorted by most balanced percentage across written exam, assignment, and quiz.",
  "lower-quiz": "Sorted by lowest quiz marks first, then lower written exam marks.",
  "lower-assignment": "Sorted by lowest assignment marks first, then lower written exam marks.",
  "higher-written": "Sorted by highest written exam marks first, then balanced remaining marks.",
};

function balanceSpread(item: ComponentBreakdown, rules: RuleConfig): number {
  const convMax = getConvertedExamMax(rules);
  const pExam = item.convertedExam / convMax;
  const pAssgn = rules.maxAssignment > 0 ? item.assignment / rules.maxAssignment : 0;
  const pQuiz = rules.maxQuiz > 0 ? item.quiz / rules.maxQuiz : 0;
  return Math.max(pExam, pAssgn, pQuiz) - Math.min(pExam, pAssgn, pQuiz);
}

export function enumerateComponentBreakdowns(params: {
  targetTotal: number;
  rules: RuleConfig;
  wholeMarksOnly: boolean;
  known?: KnownMidMarks;
  writtenExamMax?: number;
}): ComponentBreakdown[] {
  const { targetTotal, rules, wholeMarksOnly, known = {}, writtenExamMax } = params;
  const targetScaled = toMarkScaled(targetTotal);
  const stepScaled = toMarkScaled(getEffectiveStep(rules, wholeMarksOnly));
  const rawWrittenStepScaled = toMarkScaled(getEffectiveRawWrittenStep(rules, wholeMarksOnly));
  const maxAssgnScaled = toMarkScaled(rules.maxAssignment);
  const maxQuizScaled = toMarkScaled(rules.maxQuiz);
  const maxWrittenScaled = toMarkScaled(
    writtenExamMax !== undefined
      ? Math.min(rules.maxWrittenExam, writtenExamMax)
      : rules.maxWrittenExam,
  );

  const writtenValues: number[] = [];
  if (known.writtenExam !== undefined) {
    const fixed = toMarkScaled(known.writtenExam);
    if (fixed <= maxWrittenScaled) writtenValues.push(fixed);
  } else {
    for (let w = 0; w <= maxWrittenScaled; w += rawWrittenStepScaled) {
      writtenValues.push(w);
    }
  }

  const assgnValues: number[] = [];
  if (known.assignment !== undefined) {
    assgnValues.push(toMarkScaled(known.assignment));
  } else {
    for (let a = 0; a <= maxAssgnScaled; a += stepScaled) {
      assgnValues.push(a);
    }
  }

  const results: ComponentBreakdown[] = [];
  const fixedQuizScaled = known.quiz !== undefined ? toMarkScaled(known.quiz) : null;

  for (const wScaled of writtenValues) {
    const convScaled = convertWrittenExamScaled(wScaled, rules);
    for (const aScaled of assgnValues) {
      const qScaled = targetScaled - convScaled - aScaled;
      if (qScaled < 0 || qScaled > maxQuizScaled) continue;
      if (fixedQuizScaled !== null && qScaled !== fixedQuizScaled) continue;
      if (qScaled % stepScaled !== 0) continue;

      results.push({
        writtenExam: fromMarkScaled(wScaled),
        convertedExam: fromMarkScaled(convScaled),
        assignment: fromMarkScaled(aScaled),
        quiz: fromMarkScaled(qScaled),
        total: fromMarkScaled(targetScaled),
      });
    }
  }

  return results;
}

export function sortBreakdowns(
  items: ComponentBreakdown[],
  sort: CombinationSort,
  rules: RuleConfig,
): ComponentBreakdown[] {
  const copy = [...items];
  copy.sort((a, b) => {
    switch (sort) {
      case "lower-written":
        return (
          a.writtenExam - b.writtenExam ||
          balanceSpread(a, rules) - balanceSpread(b, rules) ||
          b.assignment - a.assignment
        );
      case "balanced":
        return (
          balanceSpread(a, rules) - balanceSpread(b, rules) ||
          a.writtenExam - b.writtenExam ||
          a.assignment - b.assignment
        );
      case "lower-quiz":
        return a.quiz - b.quiz || a.writtenExam - b.writtenExam || b.assignment - a.assignment;
      case "lower-assignment":
        return a.assignment - b.assignment || a.writtenExam - b.writtenExam || b.quiz - a.quiz;
      case "higher-written":
        return (
          b.writtenExam - a.writtenExam ||
          balanceSpread(a, rules) - balanceSpread(b, rules) ||
          a.quiz - b.quiz
        );
    }
  });
  return copy;
}

function breakdownKey(item: ComponentBreakdown): string {
  return `${item.writtenExam}|${item.assignment}|${item.quiz}`;
}

/**
 * Pick up to `limit` distinct curated combinations covering varied component strategies.
 */
export function selectCuratedBreakdowns(
  all: ComponentBreakdown[],
  rules: RuleConfig,
  limit = 4,
): ComponentBreakdown[] {
  if (all.length <= limit) {
    return sortBreakdowns(all, "balanced", rules);
  }

  const orderedStrategies: CombinationSort[] = [
    "lower-written",
    "balanced",
    "lower-quiz",
    "lower-assignment",
    "higher-written",
  ];

  const chosen: ComponentBreakdown[] = [];
  const seen = new Set<string>();

  for (const strategy of orderedStrategies) {
    if (chosen.length >= limit) break;
    const sorted = sortBreakdowns(all, strategy, rules);
    const pick = sorted.find((candidate) => !seen.has(breakdownKey(candidate)));
    if (pick) {
      seen.add(breakdownKey(pick));
      chosen.push(pick);
    }
  }

  return chosen;
}

export function paginateBreakdowns(params: {
  targetTotal: number;
  rules: RuleConfig;
  wholeMarksOnly: boolean;
  known?: KnownMidMarks;
  writtenExamMax?: number;
  sort?: CombinationSort;
  page?: number;
  pageSize?: number;
}): PaginatedCombinations {
  const {
    targetTotal,
    rules,
    wholeMarksOnly,
    known,
    writtenExamMax,
    sort = "lower-written",
    page = 1,
    pageSize = 10,
  } = params;

  const all = sortBreakdowns(
    enumerateComponentBreakdowns({ targetTotal, rules, wholeMarksOnly, known, writtenExamMax }),
    sort,
    rules,
  );

  const safePageSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const totalPages = Math.max(1, Math.ceil(all.length / safePageSize));
  const safePage = Math.max(1, Math.min(totalPages, Math.floor(page)));
  const start = (safePage - 1) * safePageSize;

  return {
    items: all.slice(start, start + safePageSize),
    totalCount: all.length,
    page: safePage,
    pageSize: safePageSize,
    totalPages,
    sort,
    sortDescription: SORT_DESCRIPTIONS[sort],
  };
}
