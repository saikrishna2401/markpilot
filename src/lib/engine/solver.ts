import {
  enumerateComponentBreakdowns,
  selectCuratedBreakdowns,
} from "./combinations";
import {
  computeFinalScaledFromTotals,
  convertWrittenExamScaled,
  FINAL_SCALE,
  formatFinalScaled,
  formatMark,
  formatScore,
  fromFinalScaled,
  fromMarkScaled,
  MARK_SCALE,
  toFinalScaled,
  toMarkScaled,
} from "./math";
import {
  convertWrittenExam,
  DEFAULT_RULES,
  ENGINE_VERSION,
  getEffectiveRawWrittenStep,
  getEffectiveStep,
  getMaxMidTotal,
  type RuleConfig,
  validateRuleConfig,
} from "./rules";
import {
  type AchievabilityStatus,
  type ComponentBreakdown,
  type ExplanationStep,
  type FinalScoreResult,
  type KnownMid1Result,
  type MidMarks,
  type PairCategory,
  type SolveKnownMid1Input,
  type SolveTargetOnlyInput,
  type TargetOnlyPair,
  type TargetOnlyResult,
} from "./types";
import {
  validateKnownMidMarks,
  validateMidMarks,
  validateOptionalMaxTotal,
  validateOptionalMaxWrittenExam,
  validateTarget,
} from "./validation";

function toBreakdown(marks: MidMarks, rules: RuleConfig): ComponentBreakdown {
  const writtenScaled = toMarkScaled(marks.writtenExam);
  const convScaled = convertWrittenExamScaled(writtenScaled, rules);
  const assgnScaled = toMarkScaled(marks.assignment);
  const quizScaled = toMarkScaled(marks.quiz);
  const totalScaled = convScaled + assgnScaled + quizScaled;

  return {
    writtenExam: fromMarkScaled(writtenScaled),
    convertedExam: fromMarkScaled(convScaled),
    assignment: fromMarkScaled(assgnScaled),
    quiz: fromMarkScaled(quizScaled),
    total: fromMarkScaled(totalScaled),
  };
}

export function computeMidTotal(
  marks: MidMarks,
  rules: RuleConfig = DEFAULT_RULES,
  wholeMarksOnly = false,
): number {
  validateRuleConfig(rules);
  const valid = validateMidMarks(marks, "mid", rules, wholeMarksOnly);
  return toBreakdown(valid, rules).total;
}

export function computeFinalFromTotals(
  mid1Total: number,
  mid2Total: number,
  rules: RuleConfig = DEFAULT_RULES,
): FinalScoreResult {
  validateRuleConfig(rules);
  const mid1Scaled = toMarkScaled(mid1Total);
  const mid2Scaled = toMarkScaled(mid2Total);
  const calc = computeFinalScaledFromTotals(mid1Scaled, mid2Scaled, rules);

  const exactScore = fromFinalScaled(calc.finalScaled);
  const formattedScore = formatFinalScaled(calc.finalScaled);
  const bestPct = Math.round(rules.bestWeight * 100);
  const worstPct = Math.round(rules.worstWeight * 100);

  const explanation: ExplanationStep[] = [
    {
      title: "Compare mid totals",
      detail:
        calc.higherMid === "equal"
          ? `Both Mid-1 (${formatMark(mid1Total)}) and Mid-2 (${formatMark(mid2Total)}) are equal.`
          : calc.higherMid === "mid1"
            ? `Mid-1 (${formatMark(mid1Total)}) is higher than Mid-2 (${formatMark(mid2Total)}), so Mid-1 receives ${bestPct}% weight.`
            : `Mid-2 (${formatMark(mid2Total)}) is higher than Mid-1 (${formatMark(mid1Total)}), so Mid-2 receives ${bestPct}% weight.`,
    },
    {
      title: `Apply ${bestPct}/${worstPct} weighting`,
      detail: `Final score = ${formattedScore}/30.`,
      formula: `(${formatMark(fromMarkScaled(calc.higherScaled))} × ${rules.bestWeight.toFixed(2)}) + (${formatMark(fromMarkScaled(calc.lowerScaled))} × ${rules.worstWeight.toFixed(2)}) = ${formattedScore}`,
    },
  ];

  return {
    mid1Total: fromMarkScaled(mid1Scaled),
    mid2Total: fromMarkScaled(mid2Scaled),
    mid1ConvertedExam: 0,
    mid2ConvertedExam: 0,
    higherMid: calc.higherMid,
    higherMidTotal: fromMarkScaled(calc.higherScaled),
    lowerMidTotal: fromMarkScaled(calc.lowerScaled),
    higherContribution: fromFinalScaled(calc.higherContributionScaled),
    lowerContribution: fromFinalScaled(calc.lowerContributionScaled),
    exactScore,
    exactScoreScaled: calc.finalScaled,
    formattedScore,
    explanation,
  };
}

export function computeFinalScore(
  mid1: MidMarks,
  mid2: MidMarks,
  rules: RuleConfig = DEFAULT_RULES,
  wholeMarksOnly = false,
): FinalScoreResult {
  validateRuleConfig(rules);
  const v1 = validateMidMarks(mid1, "mid1", rules, wholeMarksOnly);
  const v2 = validateMidMarks(mid2, "mid2", rules, wholeMarksOnly);
  const b1 = toBreakdown(v1, rules);
  const b2 = toBreakdown(v2, rules);
  const res = computeFinalFromTotals(b1.total, b2.total, rules);

  return {
    ...res,
    mid1ConvertedExam: b1.convertedExam,
    mid2ConvertedExam: b2.convertedExam,
    explanation: [
      {
        title: "Convert raw written exams",
        detail: `Mid-1: ${formatMark(b1.writtenExam)}/${rules.maxWrittenExam} → ${formatMark(b1.convertedExam)}/15; total ${formatMark(b1.total)}/30. Mid-2: ${formatMark(b2.writtenExam)}/${rules.maxWrittenExam} → ${formatMark(b2.convertedExam)}/15; total ${formatMark(b2.total)}/30.`,
      },
      ...res.explanation,
    ],
  };
}

/**
 * Closed-form theoretical oracle for required Mid-2 total (no grid or fixed-component rounding).
 * Used to cross-check the grid enumeration solver in property and unit tests.
 */
export function closedFormRequiredMid2(
  mid1Total: number,
  target: number,
  rules: RuleConfig = DEFAULT_RULES,
): number {
  const securedAtZero = rules.bestWeight * mid1Total;
  if (target <= securedAtZero) return 0;
  if (target <= mid1Total) {
    return (target - rules.bestWeight * mid1Total) / rules.worstWeight;
  }
  return (target - rules.worstWeight * mid1Total) / rules.bestWeight;
}

function getFeasibleMid2TotalsScaled(
  rules: RuleConfig,
  wholeMarksOnly: boolean,
  mid2Known: { writtenExam?: number; assignment?: number; quiz?: number },
): number[] {
  const stepScaled = toMarkScaled(getEffectiveStep(rules, wholeMarksOnly));

  const minConv =
    mid2Known.writtenExam !== undefined
      ? convertWrittenExamScaled(toMarkScaled(mid2Known.writtenExam), rules)
      : 0;
  const maxConv =
    mid2Known.writtenExam !== undefined
      ? minConv
      : convertWrittenExamScaled(toMarkScaled(rules.maxWrittenExam), rules);

  const minAssgn =
    mid2Known.assignment !== undefined ? toMarkScaled(mid2Known.assignment) : 0;
  const maxAssgn =
    mid2Known.assignment !== undefined ? minAssgn : toMarkScaled(rules.maxAssignment);

  const minQuiz = mid2Known.quiz !== undefined ? toMarkScaled(mid2Known.quiz) : 0;
  const maxQuiz = mid2Known.quiz !== undefined ? minQuiz : toMarkScaled(rules.maxQuiz);

  // Converted written marks are always whole integers (Math.ceil(raw / examDivisor)).
  const feasibleSet = new Set<number>();
  for (let w = minConv; w <= maxConv; w += MARK_SCALE) {
    for (let a = minAssgn; a <= maxAssgn; a += stepScaled) {
      const remMin = w + a + minQuiz;
      const remMax = w + a + maxQuiz;
      for (let t = remMin; t <= remMax; t += stepScaled) {
        feasibleSet.add(t);
      }
    }
  }

  return Array.from(feasibleSet).sort((x, y) => x - y);
}

export function solveKnownMid1(
  input: SolveKnownMid1Input,
  rules: RuleConfig = DEFAULT_RULES,
): KnownMid1Result {
  validateRuleConfig(rules);
  const wholeMarksOnly = Boolean(input.wholeMarksOnly);
  const validMid1 = validateMidMarks(input.mid1, "mid1", rules, wholeMarksOnly);
  const validTarget = validateTarget(input.target, "target", rules);
  const validKnown = validateKnownMidMarks(input.mid2Known, "mid2Known", rules, wholeMarksOnly);

  const mid1Breakdown = toBreakdown(validMid1, rules);
  const mid1Scaled = toMarkScaled(mid1Breakdown.total);
  const targetScaled = toFinalScaled(validTarget);

  const knownConvScaled =
    validKnown.writtenExam !== undefined
      ? convertWrittenExamScaled(toMarkScaled(validKnown.writtenExam), rules)
      : 0;
  const knownAssgnScaled =
    validKnown.assignment !== undefined ? toMarkScaled(validKnown.assignment) : 0;
  const knownQuizScaled = validKnown.quiz !== undefined ? toMarkScaled(validKnown.quiz) : 0;
  const knownSumScaled = knownConvScaled + knownAssgnScaled + knownQuizScaled;

  const feasibleTotals = getFeasibleMid2TotalsScaled(rules, wholeMarksOnly, validKnown);
  const maxMid2Scaled = feasibleTotals[feasibleTotals.length - 1] ?? 0;
  const minMid2Scaled = feasibleTotals[0] ?? 0;

  const maxOutcome = computeFinalScaledFromTotals(mid1Scaled, maxMid2Scaled, rules);
  const minOutcome = computeFinalScaledFromTotals(mid1Scaled, minMid2Scaled, rules);

  const bestPct = Math.round(rules.bestWeight * 100);
  const worstPct = Math.round(rules.worstWeight * 100);
  const maxTotalPossible = getMaxMidTotal(rules);

  const hasFixedMid2 =
    validKnown.writtenExam !== undefined ||
    validKnown.assignment !== undefined ||
    validKnown.quiz !== undefined;

  const explanation: ExplanationStep[] = [
    {
      title: "Mid-1 total calculated",
      detail: `Written exam ${formatMark(mid1Breakdown.writtenExam)}/${rules.maxWrittenExam} converts to ${formatMark(mid1Breakdown.convertedExam)}/15 (rounded up for odd marks). Adding assignment (${formatMark(mid1Breakdown.assignment)}/5) and quiz (${formatMark(mid1Breakdown.quiz)}/10) gives ${formatMark(mid1Breakdown.total)}/30.`,
      formula: `ceil(${formatMark(mid1Breakdown.writtenExam)} ÷ ${rules.examDivisor}) + ${formatMark(mid1Breakdown.assignment)} + ${formatMark(mid1Breakdown.quiz)} = ${formatMark(mid1Breakdown.total)}`,
    },
  ];

  // Find smallest feasible Mid-2 total meeting or exceeding target using exact integers.
  let requiredScaled: number | null = null;
  for (const candidateScaled of feasibleTotals) {
    const outcome = computeFinalScaledFromTotals(mid1Scaled, candidateScaled, rules);
    if (outcome.finalScaled >= targetScaled) {
      requiredScaled = candidateScaled;
      break;
    }
  }

  // Also check if Mid-1 alone secures the target when Mid-2 is strictly 0.
  const atZeroOutcome = computeFinalScaledFromTotals(mid1Scaled, 0, rules);
  const securedByMid1Alone = atZeroOutcome.finalScaled >= targetScaled;

  // Impossible case
  if (requiredScaled === null) {
    const shortfallScaled = targetScaled - maxOutcome.finalScaled;
    const shortfall = fromFinalScaled(shortfallScaled);
    const shortfallFormatted = formatFinalScaled(shortfallScaled);
    const maxFinalFormatted = formatFinalScaled(maxOutcome.finalScaled);

    const maxWithoutConstraints = computeFinalScaledFromTotals(
      mid1Scaled,
      toMarkScaled(maxTotalPossible),
      rules,
    );
    const impossibilityReason =
      hasFixedMid2 && maxWithoutConstraints.finalScaled >= targetScaled
        ? `Your fixed Mid-2 marks cap your Mid-2 total at ${formatMark(fromMarkScaled(maxMid2Scaled))}/30, limiting your maximum final score to ${maxFinalFormatted}/30.`
        : `Even with full marks (${maxTotalPossible}/30) in Mid-2, your Mid-1 total of ${formatMark(mid1Breakdown.total)}/30 limits your maximum final score to ${maxFinalFormatted}/30.`;

    explanation.push(
      {
        title: "Maximum achievable score",
        detail: `With Mid-2 capped at ${formatMark(fromMarkScaled(maxMid2Scaled))}/30, the highest possible final score is ${maxFinalFormatted}/30.`,
        formula: `(${formatMark(fromMarkScaled(maxOutcome.higherScaled))} × ${rules.bestWeight.toFixed(2)}) + (${formatMark(fromMarkScaled(maxOutcome.lowerScaled))} × ${rules.worstWeight.toFixed(2)}) = ${maxFinalFormatted}`,
      },
      {
        title: "Target shortfall",
        detail: `Target ${formatScore(validTarget)}/30 exceeds the maximum achievable score by ${shortfallFormatted} marks.`,
        formula: `${formatScore(validTarget)} − ${maxFinalFormatted} = ${shortfallFormatted}`,
      },
    );

    return {
      engineVersion: ENGINE_VERSION,
      mode: "known-mid1",
      wholeMarksOnly,
      mid1: mid1Breakdown,
      mid2Known: validKnown,
      target: validTarget,
      formattedTarget: formatScore(validTarget),
      status: "not-achievable",
      statusMessage: "This target cannot be reached with the current marks.",
      requiredMid2Total: null,
      projectedFinalScore: null,
      projectedFinalFormatted: null,
      higherMidAtRequired: null,
      knownMid2Contribution: fromMarkScaled(knownSumScaled),
      remainingMarksNeeded: null,
      minimumWrittenExam: {
        raw: validKnown.writtenExam ?? rules.maxWrittenExam,
        converted: convertWrittenExam(validKnown.writtenExam ?? rules.maxWrittenExam, rules),
        assumedFullAssignment: validKnown.assignment === undefined,
        assumedFullQuiz: validKnown.quiz === undefined,
        isFixed: validKnown.writtenExam !== undefined,
        achievable: false,
      },
      maxAchievableMid2Total: fromMarkScaled(maxMid2Scaled),
      maxAchievableFinalScore: fromFinalScaled(maxOutcome.finalScaled),
      maxAchievableFinalFormatted: maxFinalFormatted,
      shortfall,
      shortfallFormatted,
      impossibilityReason,
      curatedCombinations: [],
      totalCombinationCount: 0,
      explanation,
    };
  }

  const requiredMid2Total = fromMarkScaled(requiredScaled);
  const projectedOutcome = computeFinalScaledFromTotals(mid1Scaled, requiredScaled, rules);
  const projectedFinalFormatted = formatFinalScaled(projectedOutcome.finalScaled);
  const remainingScaled = Math.max(0, requiredScaled - knownSumScaled);

  let status: AchievabilityStatus;
  let statusMessage: string;

  if (securedByMid1Alone) {
    status = "already-secured";
    statusMessage = "Your Mid-1 marks already secure this target.";
  } else if (requiredScaled >= toMarkScaled(rules.highEffortThreshold)) {
    status = "high-effort";
    statusMessage = "This target is achievable, but it requires high Mid-2 marks.";
  } else {
    status = "achievable";
    statusMessage = `You need at least ${formatMark(requiredMid2Total)}/30 in Mid-2.`;
  }

  // Compute minimum raw written exam needed when other components are fixed or assumed full.
  const assumedAssgnScaled =
    validKnown.assignment !== undefined
      ? toMarkScaled(validKnown.assignment)
      : toMarkScaled(rules.maxAssignment);
  const assumedQuizScaled =
    validKnown.quiz !== undefined
      ? toMarkScaled(validKnown.quiz)
      : toMarkScaled(rules.maxQuiz);

  const rawWrittenStepScaled = toMarkScaled(getEffectiveRawWrittenStep(rules, wholeMarksOnly));
  let minWrittenExam: KnownMid1Result["minimumWrittenExam"] = null;

  if (validKnown.writtenExam !== undefined) {
    const fixedRaw = validKnown.writtenExam;
    const fixedConvScaled = convertWrittenExamScaled(toMarkScaled(fixedRaw), rules);
    const totalWithFull = fixedConvScaled + assumedAssgnScaled + assumedQuizScaled;
    const outcomeWithFull = computeFinalScaledFromTotals(mid1Scaled, totalWithFull, rules);
    minWrittenExam = {
      raw: fixedRaw,
      converted: fromMarkScaled(fixedConvScaled),
      assumedFullAssignment: validKnown.assignment === undefined,
      assumedFullQuiz: validKnown.quiz === undefined,
      isFixed: true,
      achievable: outcomeWithFull.finalScaled >= targetScaled,
    };
  } else {
    let foundRaw: number | null = null;
    for (
      let wScaled = 0;
      wScaled <= toMarkScaled(rules.maxWrittenExam);
      wScaled += rawWrittenStepScaled
    ) {
      const convScaled = convertWrittenExamScaled(wScaled, rules);
      const totalScaled = convScaled + assumedAssgnScaled + assumedQuizScaled;
      const outcome = computeFinalScaledFromTotals(mid1Scaled, totalScaled, rules);
      if (outcome.finalScaled >= targetScaled) {
        foundRaw = fromMarkScaled(wScaled);
        break;
      }
    }
    minWrittenExam = {
      raw: foundRaw ?? rules.maxWrittenExam,
      converted: convertWrittenExam(foundRaw ?? rules.maxWrittenExam, rules),
      assumedFullAssignment: validKnown.assignment === undefined,
      assumedFullQuiz: validKnown.quiz === undefined,
      isFixed: false,
      achievable: foundRaw !== null,
    };
  }

  // Enumerate all feasible combinations for the required Mid-2 total.
  const allBreakdowns = enumerateComponentBreakdowns({
    targetTotal: requiredMid2Total,
    rules,
    wholeMarksOnly,
    known: validKnown,
  });
  const curatedCombinations = selectCuratedBreakdowns(allBreakdowns, rules, 4);

  const higherLabel =
    projectedOutcome.higherMid === "equal"
      ? "Both mids are equal"
      : projectedOutcome.higherMid === "mid1"
        ? `Mid-1 (${formatMark(mid1Breakdown.total)}) receives ${bestPct}% weight and Mid-2 (${formatMark(requiredMid2Total)}) receives ${worstPct}%`
        : `Mid-2 (${formatMark(requiredMid2Total)}) receives ${bestPct}% weight and Mid-1 (${formatMark(mid1Breakdown.total)}) receives ${worstPct}%`;

  explanation.push({
    title: "Minimum Mid-2 requirement",
    detail: securedByMid1Alone
      ? `Even at ${formatMark(fromMarkScaled(minMid2Scaled))}/30 in Mid-2, your final score is ${formatFinalScaled(minOutcome.finalScaled)}/30. Your final score can still rise as your Mid-2 marks increase.`
      : `${higherLabel}.`,
    formula: `(${formatMark(fromMarkScaled(projectedOutcome.higherScaled))} × ${rules.bestWeight.toFixed(2)}) + (${formatMark(fromMarkScaled(projectedOutcome.lowerScaled))} × ${rules.worstWeight.toFixed(2)}) = ${projectedFinalFormatted}`,
  });

  if (hasFixedMid2 && !securedByMid1Alone) {
    explanation.push({
      title: "Remaining marks after known Mid-2 components",
      detail: `Your entered Mid-2 components contribute ${formatMark(fromMarkScaled(knownSumScaled))}/30, leaving ${formatMark(fromMarkScaled(remainingScaled))} more marks to reach ${formatMark(requiredMid2Total)}/30.`,
    });
  }

  return {
    engineVersion: ENGINE_VERSION,
    mode: "known-mid1",
    wholeMarksOnly,
    mid1: mid1Breakdown,
    mid2Known: validKnown,
    target: validTarget,
    formattedTarget: formatScore(validTarget),
    status,
    statusMessage,
    requiredMid2Total,
    projectedFinalScore: fromFinalScaled(projectedOutcome.finalScaled),
    projectedFinalFormatted,
    higherMidAtRequired: projectedOutcome.higherMid,
    knownMid2Contribution: fromMarkScaled(knownSumScaled),
    remainingMarksNeeded: fromMarkScaled(remainingScaled),
    minimumWrittenExam: minWrittenExam,
    maxAchievableMid2Total: fromMarkScaled(maxMid2Scaled),
    maxAchievableFinalScore: fromFinalScaled(maxOutcome.finalScaled),
    maxAchievableFinalFormatted: formatFinalScaled(maxOutcome.finalScaled),
    shortfall: 0,
    shortfallFormatted: "0.00",
    impossibilityReason: null,
    curatedCombinations,
    totalCombinationCount: allBreakdowns.length,
    explanation,
  };
}

interface CandidatePair {
  mid1Scaled: number;
  mid2Scaled: number;
  finalScaled: number;
  overshootScaled: number;
  diff: number; // mid1Scaled - mid2Scaled
  absDiff: number;
  higherMid: "mid1" | "mid2" | "equal";
  higherScaled: number;
  lowerScaled: number;
}

const CATEGORY_LABELS: Record<PairCategory, string> = {
  balanced: "Balanced",
  "lower-mid1": "Lower Mid-1",
  "lower-mid2": "Lower Mid-2",
  "mid1-focused": "Mid-1 focused",
  "mid2-focused": "Mid-2 focused",
  alternative: "Alternative",
};

function describeTradeOff(category: PairCategory, mid1: number, mid2: number): string {
  switch (category) {
    case "balanced":
      return "Similar effort across both mids with steady pacing.";
    case "lower-mid1":
      return `Gives breathing room in Mid-1 (${formatMark(mid1)}), relying more on Mid-2 (${formatMark(mid2)}).`;
    case "lower-mid2":
      return `Reduces Mid-2 pressure (${formatMark(mid2)}) by aiming higher in Mid-1 (${formatMark(mid1)}).`;
    case "mid1-focused":
      return `Stronger Mid-1 (${formatMark(mid1)}) leaves a lower target for Mid-2 (${formatMark(mid2)}).`;
    case "mid2-focused":
      return `Allows a softer Mid-1 (${formatMark(mid1)}) if you plan a stronger Mid-2 (${formatMark(mid2)}).`;
    case "alternative":
      return `Distinct feasible split: ${formatMark(mid1)} in Mid-1 and ${formatMark(mid2)} in Mid-2.`;
  }
}

export function solveTargetOnly(
  input: SolveTargetOnlyInput,
  rules: RuleConfig = DEFAULT_RULES,
): TargetOnlyResult {
  validateRuleConfig(rules);
  const wholeMarksOnly = Boolean(input.wholeMarksOnly);
  const validTarget = validateTarget(input.target, "target", rules);
  const targetScaled = toFinalScaled(validTarget);

  const constraints = input.constraints ?? {};
  const mid1Max = validateOptionalMaxTotal(constraints.mid1Max, "constraints.mid1Max", rules);
  const mid2Max = validateOptionalMaxTotal(constraints.mid2Max, "constraints.mid2Max", rules);
  const writtenExam1Max = validateOptionalMaxWrittenExam(
    constraints.writtenExam1Max,
    "constraints.writtenExam1Max",
    rules,
  );
  const writtenExam2Max = validateOptionalMaxWrittenExam(
    constraints.writtenExam2Max,
    "constraints.writtenExam2Max",
    rules,
  );

  const maxTotalPossible = getMaxMidTotal(rules);
  const effectiveMid1Max = Math.min(
    mid1Max ?? maxTotalPossible,
    writtenExam1Max !== undefined
      ? convertWrittenExam(writtenExam1Max, rules) + rules.maxAssignment + rules.maxQuiz
      : maxTotalPossible,
  );
  const effectiveMid2Max = Math.min(
    mid2Max ?? maxTotalPossible,
    writtenExam2Max !== undefined
      ? convertWrittenExam(writtenExam2Max, rules) + rules.maxAssignment + rules.maxQuiz
      : maxTotalPossible,
  );

  const stepScaled = toMarkScaled(getEffectiveStep(rules, wholeMarksOnly));
  const mid1Totals: number[] = [];
  const mid2Totals: number[] = [];

  for (let t = 0; t <= toMarkScaled(effectiveMid1Max); t += stepScaled) {
    if (
      writtenExam1Max === undefined ||
      enumerateComponentBreakdowns({
        targetTotal: fromMarkScaled(t),
        rules,
        wholeMarksOnly,
        writtenExamMax: writtenExam1Max,
      }).length > 0
    ) {
      mid1Totals.push(t);
    }
  }

  for (let t = 0; t <= toMarkScaled(effectiveMid2Max); t += stepScaled) {
    if (
      writtenExam2Max === undefined ||
      enumerateComponentBreakdowns({
        targetTotal: fromMarkScaled(t),
        rules,
        wholeMarksOnly,
        writtenExamMax: writtenExam2Max,
      }).length > 0
    ) {
      mid2Totals.push(t);
    }
  }

  // Keep only non-dominated minimal pairs? We still count every feasible pair accurately,
  // and prioritize pairs close to the target for suggestions.
  const allFeasible: CandidatePair[] = [];
  for (const m1 of mid1Totals) {
    for (const m2 of mid2Totals) {
      const outcome = computeFinalScaledFromTotals(m1, m2, rules);
      if (outcome.finalScaled >= targetScaled) {
        allFeasible.push({
          mid1Scaled: m1,
          mid2Scaled: m2,
          finalScaled: outcome.finalScaled,
          overshootScaled: outcome.finalScaled - targetScaled,
          diff: m1 - m2,
          absDiff: Math.abs(m1 - m2),
          higherMid: outcome.higherMid,
          higherScaled: outcome.higherScaled,
          lowerScaled: outcome.lowerScaled,
        });
      }
    }
  }

  if (allFeasible.length === 0) {
    return {
      engineVersion: ENGINE_VERSION,
      mode: "target-only",
      wholeMarksOnly,
      target: validTarget,
      formattedTarget: formatScore(validTarget),
      constraints: { mid1Max, mid2Max, writtenExam1Max, writtenExam2Max },
      status: "no-feasible-combinations",
      statusMessage: "No feasible combinations reach this target under the current constraints.",
      totalFeasiblePairCount: 0,
      suggestions: [],
      fewerThanFiveReason:
        "Try lowering the target or relaxing the maximum marks constraints.",
      explanation: [
        {
          title: "No feasible pair found",
          detail: `No combination of Mid-1 (up to ${formatMark(effectiveMid1Max)}/30) and Mid-2 (up to ${formatMark(effectiveMid2Max)}/30) reaches ${formatScore(validTarget)}/30.`,
        },
      ],
    };
  }

  const pairKey = (p: CandidatePair) => `${p.mid1Scaled}|${p.mid2Scaled}`;
  const used = new Set<string>();
  const picked: Array<{ pair: CandidatePair; category: PairCategory }> = [];

  const pickOne = (
    category: PairCategory,
    filterFn: (p: CandidatePair) => boolean,
    scoreFn: (p: CandidatePair) => number,
  ) => {
    const candidates = allFeasible.filter((p) => !used.has(pairKey(p)) && filterFn(p));
    if (candidates.length === 0) return;
    candidates.sort((a, b) => {
      const sa = scoreFn(a);
      const sb = scoreFn(b);
      return sa - sb || a.overshootScaled - b.overshootScaled || a.mid1Scaled - b.mid1Scaled || a.mid2Scaled - b.mid2Scaled;
    });
    const best = candidates[0]!;
    used.add(pairKey(best));
    picked.push({ pair: best, category });
  };

  // Prefer pairs close to target with meaningful spread across the 5 strategies.
  const overshootPenalty = (p: CandidatePair) => p.overshootScaled * 2.5;

  // 1. Balanced: minimize |mid1 - mid2| and overshoot.
  pickOne(
    "balanced",
    () => true,
    (p) => overshootPenalty(p) + p.absDiff * 15,
  );

  // 2. Lower Mid-1: moderate gap with mid1 < mid2 (e.g., 2 to 3.5 marks lower).
  pickOne(
    "lower-mid1",
    (p) => p.diff < 0,
    (p) => overshootPenalty(p) + Math.abs(p.absDiff - 250) * 8,
  );

  // 3. Lower Mid-2: moderate gap with mid2 < mid1 (mirror symmetry!).
  pickOne(
    "lower-mid2",
    (p) => p.diff > 0,
    (p) => overshootPenalty(p) + Math.abs(p.absDiff - 250) * 8,
  );

  // 4. Mid-1 focused: larger positive gap (mid1 > mid2) that differs meaningfully from Lower Mid-2.
  const lowerMid2Gap = picked.find((x) => x.category === "lower-mid2")?.pair.absDiff ?? 250;
  pickOne(
    "mid1-focused",
    (p) => p.diff > 0 && p.absDiff > lowerMid2Gap,
    (p) => overshootPenalty(p) + Math.abs(p.absDiff - 400) * 6,
  );

  // 5. Mid-2 focused: larger negative gap (mid2 > mid1) that differs meaningfully from Lower Mid-1.
  const lowerMid1Gap = picked.find((x) => x.category === "lower-mid1")?.pair.absDiff ?? 250;
  pickOne(
    "mid2-focused",
    (p) => p.diff < 0 && p.absDiff > lowerMid1Gap,
    (p) => overshootPenalty(p) + Math.abs(p.absDiff - 400) * 6,
  );

  // Fill any remaining slots up to 5 with closest distinct feasible pairs.
  if (picked.length < 5) {
    const remaining = allFeasible
      .filter((p) => !used.has(pairKey(p)))
      .sort(
        (a, b) =>
          a.overshootScaled - b.overshootScaled ||
          a.absDiff - b.absDiff ||
          b.mid1Scaled - a.mid1Scaled ||
          a.mid2Scaled - b.mid2Scaled,
      );
    for (const candidate of remaining) {
      if (picked.length >= 5) break;
      used.add(pairKey(candidate));
      picked.push({ pair: candidate, category: "alternative" });
    }
  }

  const suggestions: TargetOnlyPair[] = picked.map(({ pair, category }) => {
    const mid1Total = fromMarkScaled(pair.mid1Scaled);
    const mid2Total = fromMarkScaled(pair.mid2Scaled);

    const m1Breakdowns = enumerateComponentBreakdowns({
      targetTotal: mid1Total,
      rules,
      wholeMarksOnly,
      writtenExamMax: writtenExam1Max,
    });
    const m2Breakdowns = enumerateComponentBreakdowns({
      targetTotal: mid2Total,
      rules,
      wholeMarksOnly,
      writtenExamMax: writtenExam2Max,
    });

    const m1Curated = selectCuratedBreakdowns(m1Breakdowns, rules, 1);
    const m2Curated = selectCuratedBreakdowns(m2Breakdowns, rules, 1);

    return {
      id: `${formatMark(mid1Total)}-${formatMark(mid2Total)}`,
      category,
      categoryLabel: CATEGORY_LABELS[category],
      tradeOff: describeTradeOff(category, mid1Total, mid2Total),
      mid1Total,
      mid2Total,
      higherMid: pair.higherMid,
      higherMidTotal: fromMarkScaled(pair.higherScaled),
      lowerMidTotal: fromMarkScaled(pair.lowerScaled),
      exactFinalScore: fromFinalScaled(pair.finalScaled),
      formattedFinalScore: formatFinalScaled(pair.finalScaled),
      overshoot: fromFinalScaled(pair.overshootScaled),
      formattedOvershoot: formatFinalScaled(pair.overshootScaled),
      mid1SampleBreakdown: m1Curated[0]!,
      mid2SampleBreakdown: m2Curated[0]!,
      mid1CombinationCount: m1Breakdowns.length,
      mid2CombinationCount: m2Breakdowns.length,
    };
  });

  const fewerThanFiveReason =
    suggestions.length < 5
      ? suggestions.length === 1
        ? `Only 1 feasible pair (${formatMark(suggestions[0]!.mid1Total)} / ${formatMark(suggestions[0]!.mid2Total)}) reaches ${formatScore(validTarget)}/30 on this mark grid and constraint set.`
        : `Only ${suggestions.length} feasible pairs reach ${formatScore(validTarget)}/30 on this mark grid and constraint set.`
      : null;

  return {
    engineVersion: ENGINE_VERSION,
    mode: "target-only",
    wholeMarksOnly,
    target: validTarget,
    formattedTarget: formatScore(validTarget),
    constraints: { mid1Max, mid2Max, writtenExam1Max, writtenExam2Max },
    status: "feasible",
    statusMessage:
      suggestions.length === 1
        ? "1 calculated combination reaches this target."
        : `Showing ${suggestions.length} calculated combinations from ${allFeasible.length.toLocaleString()} feasible pairs.`,
    totalFeasiblePairCount: allFeasible.length,
    suggestions,
    fewerThanFiveReason,
    explanation: [
      {
        title: "Search space checked",
        detail: `Checked ${mid1Totals.length} possible Mid-1 totals × ${mid2Totals.length} possible Mid-2 totals on the ${wholeMarksOnly ? "whole-marks" : "half-mark"} grid using exact integer arithmetic.`,
      },
      {
        title: "Ranking method",
        detail: `Found ${allFeasible.length.toLocaleString()} feasible pairs meeting or exceeding ${formatScore(validTarget)}/30. Suggestions are deterministically selected across balanced, lower Mid-1, lower Mid-2, Mid-1 focused, and Mid-2 focused splits with minimal overshoot.`,
      },
    ],
  };
}

/** Convenience helper to check how many scaled units remain in a FINAL_SCALE integer. */
export { FINAL_SCALE, MARK_SCALE };
