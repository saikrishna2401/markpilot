import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  closedFormRequiredMid2,
  computeFinalFromTotals,
  computeFinalScore,
  computeMidTotal,
  convertWrittenExam,
  DEFAULT_RULES,
  ENGINE_VERSION,
  enumerateComponentBreakdowns,
  formatMark,
  formatScore,
  hasAtMostDecimals,
  isOnGrid,
  paginateBreakdowns,
  parseStrictDecimal,
  solveKnownMid1,
  solveTargetOnly,
  sortBreakdowns,
  validateRuleConfig,
  ValidationError,
  type MidMarks,
} from "./index";

/** Helper to turn a feasible total (0–30 in 0.5 steps) into valid raw MidMarks. */
function marksForTotal(total: number): MidMarks {
  // Fill quiz first (up to 10), assignment next (up to 5), remaining via even raw written exam.
  let rem = Math.round(total * 2); // half-marks
  const quizHalf = Math.min(20, rem);
  rem -= quizHalf;
  const assgnHalf = Math.min(10, rem);
  rem -= assgnHalf;
  // Remaining must be put into written exam (which converts to whole integers 0..15).
  // Move 0.5 from quiz/assignment if rem is odd so converted exam is exact.
  let finalQuiz = quizHalf / 2;
  let finalAssgn = assgnHalf / 2;
  if (rem % 2 !== 0) {
    if (finalQuiz >= 0.5) {
      finalQuiz -= 0.5;
      rem += 1;
    } else {
      finalAssgn -= 0.5;
      rem += 1;
    }
  }
  const convWhole = rem / 2;
  return {
    writtenExam: convWhole * 2,
    assignment: finalAssgn,
    quiz: finalQuiz,
  };
}

describe("MarkPilot calculation engine — rules & math helpers", () => {
  it("converts raw written exam 22/30 to 11/15 and matches the worked example", () => {
    const mid1: MidMarks = { writtenExam: 22, assignment: 4, quiz: 8 };
    const mid2: MidMarks = { writtenExam: 26, assignment: 4.5, quiz: 8 };

    expect(computeMidTotal(mid1)).toBe(23);
    expect(computeMidTotal(mid2)).toBe(25.5);

    const res = computeFinalScore(mid1, mid2);
    expect(res.mid1ConvertedExam).toBe(11);
    expect(res.mid2ConvertedExam).toBe(13);
    expect(res.higherMid).toBe("mid2");
    expect(res.formattedScore).toBe("25.00");
    expect(res.exactScore).toBe(25);
  });

  it("formats marks and scores accurately", () => {
    expect(formatMark(25)).toBe("25");
    expect(formatMark(25.5)).toBe("25.5");
    expect(formatMark(25.25)).toBe("25.25");
    expect(formatScore(25)).toBe("25.00");
    expect(formatScore(24.6)).toBe("24.60");
  });

  it("strictly parses decimal strings and rejects invalid notations", () => {
    expect(parseStrictDecimal("22")).toBe(22);
    expect(parseStrictDecimal(" 4.5 ")).toBe(4.5);
    expect(parseStrictDecimal("-1")).toBe(-1);
    expect(parseStrictDecimal(15)).toBe(15);
    expect(parseStrictDecimal(NaN)).toBeNull();
    expect(parseStrictDecimal(Infinity)).toBeNull();
    expect(parseStrictDecimal("")).toBeNull();
    expect(parseStrictDecimal("   ")).toBeNull();
    expect(parseStrictDecimal("0x10")).toBeNull();
    expect(parseStrictDecimal("1e2")).toBeNull();
    expect(parseStrictDecimal("12abc")).toBeNull();
    expect(parseStrictDecimal("NaN")).toBeNull();
  });

  it("checks grid alignment and decimal limits accurately", () => {
    expect(isOnGrid(4.5, 0.5)).toBe(true);
    expect(isOnGrid(4.25, 0.5)).toBe(false);
    expect(isOnGrid(4, 1)).toBe(true);
    expect(isOnGrid(4.5, 1)).toBe(false);
    expect(isOnGrid(4, 0)).toBe(false);
    expect(hasAtMostDecimals(25.05, 2)).toBe(true);
    expect(hasAtMostDecimals(25.055, 2)).toBe(false);
    expect(hasAtMostDecimals(NaN, 2)).toBe(false);
  });

  it("validates RuleConfig strictly", () => {
    expect(() => validateRuleConfig(DEFAULT_RULES)).not.toThrow();
    expect(() => validateRuleConfig({ ...DEFAULT_RULES, maxWrittenExam: 0 })).toThrow();
    expect(() => validateRuleConfig({ ...DEFAULT_RULES, examDivisor: 0 })).toThrow();
    expect(() => validateRuleConfig({ ...DEFAULT_RULES, maxAssignment: -1 })).toThrow();
    expect(() => validateRuleConfig({ ...DEFAULT_RULES, maxQuiz: -1 })).toThrow();
    expect(() =>
      validateRuleConfig({ ...DEFAULT_RULES, bestWeight: 0.7, worstWeight: 0.2 }),
    ).toThrow();
    expect(() =>
      validateRuleConfig({ ...DEFAULT_RULES, bestWeight: 0.4, worstWeight: 0.6 }),
    ).toThrow();
    expect(() => validateRuleConfig({ ...DEFAULT_RULES, componentStep: 0 })).toThrow();
  });
});

describe("MarkPilot calculation engine — required final score cases", () => {
  const cases: Array<[number, number, string, "mid1" | "mid2" | "equal"]> = [
    [20, 20, "20.00", "equal"],
    [27, 15, "24.60", "mid1"],
    [15, 27, "24.60", "mid2"],
    [0, 0, "0.00", "equal"],
    [30, 30, "30.00", "equal"],
    [23, 26, "25.40", "mid2"],
    [17.5, 23.5, "22.30", "mid2"],
  ];

  for (const [m1, m2, expected, higher] of cases) {
    it(`computes final score for Mid-1=${m1}, Mid-2=${m2} -> ${expected}`, () => {
      const fromTotals = computeFinalFromTotals(m1, m2);
      expect(fromTotals.formattedScore).toBe(expected);
      expect(fromTotals.higherMid).toBe(higher);

      const fromRaw = computeFinalScore(marksForTotal(m1), marksForTotal(m2));
      expect(fromRaw.formattedScore).toBe(expected);
      expect(fromRaw.higherMid).toBe(higher);
    });
  }
});

describe("MarkPilot calculation engine — required Mode A solver cases", () => {
  const achievableCases: Array<[number, number, number, string]> = [
    [23, 25.0, 25.5, "achievable"],
    [23, 25.05, 26.0, "achievable"],
    [23, 27.0, 28.0, "high-effort"],
    [23, 28.6, 30.0, "high-effort"],
    [25, 20.0, 0, "already-secured"],
    [25, 20.1, 0.5, "achievable"],
    [25, 22.0, 10.0, "achievable"],
    [0, 24.0, 30.0, "high-effort"],
    [30, 30.0, 30.0, "high-effort"],
  ];

  for (const [m1, target, expectedMinMid2, expectedStatus] of achievableCases) {
    it(`Mid-1=${m1}, target=${target.toFixed(2)} -> min Mid-2=${expectedMinMid2} (${expectedStatus})`, () => {
      const res = solveKnownMid1({ mid1: marksForTotal(m1), target });
      expect(res.status).toBe(expectedStatus);
      expect(res.requiredMid2Total).toBe(expectedMinMid2);
      expect(res.shortfall).toBe(0);
      expect(res.explanation.length).toBeGreaterThanOrEqual(2);
    });
  }

  const impossibleCases: Array<[number, number, string, string]> = [
    [23, 28.7, "28.60", "0.10"],
    [23, 30.0, "28.60", "1.40"],
    [0, 24.1, "24.00", "0.10"],
  ];

  for (const [m1, target, maxFinal, shortfall] of impossibleCases) {
    it(`Mid-1=${m1}, target=${target.toFixed(2)} -> impossible (max ${maxFinal}, shortfall ${shortfall})`, () => {
      const res = solveKnownMid1({ mid1: marksForTotal(m1), target });
      expect(res.status).toBe("not-achievable");
      expect(res.requiredMid2Total).toBeNull();
      expect(res.maxAchievableFinalFormatted).toBe(maxFinal);
      expect(res.shortfallFormatted).toBe(shortfall);
      expect(res.impossibilityReason).toBeTruthy();
      expect(res.curatedCombinations).toEqual([]);
    });
  }

  it("rounds odd raw written exam marks UP to the next whole number", () => {
    const table: Array<[number, number]> = [
      [0, 0],
      [1, 1],
      [19, 10],
      [20, 10],
      [21, 11],
      [22, 11],
      [23, 12],
      [24, 12],
      [25, 13],
      [29, 15],
      [30, 15],
    ];
    for (const [raw, expected] of table) {
      expect(convertWrittenExam(raw, DEFAULT_RULES)).toBe(expected);
      expect(computeMidTotal({ writtenExam: raw, assignment: 0, quiz: 0 })).toBe(expected);
    }
    expect(ENGINE_VERSION).toBe("2.0.0");

    // Odd Mid-1 written exam 23 -> 12 (+4+8 = 24, NOT 23.5)
    const oddPlan = solveKnownMid1({
      mid1: { writtenExam: 23, assignment: 4, quiz: 8 },
      target: 26,
    });
    expect(oddPlan.mid1.convertedExam).toBe(12);
    expect(oddPlan.mid1.total).toBe(24);
    expect(oddPlan.requiredMid2Total).toBe(26.5);
  });

  it("respects fixed assignment=5 and quiz=9 with ceil rounding -> min raw written exam 23/30 (12/15)", () => {
    const res = solveKnownMid1({
      mid1: marksForTotal(23),
      target: 25,
      mid2Known: { assignment: 5, quiz: 9 },
    });
    expect(res.status).toBe("achievable");
    // Available Mid-2 totals with assignment=5, quiz=9 are integers 14..29 (since ceil(w/2) is always integer).
    // 25.5 is not attainable; smallest feasible total >= 25.5 is 26 (raw written 23 or 24 -> 12/15).
    expect(res.requiredMid2Total).toBe(26);
    expect(res.minimumWrittenExam).toMatchObject({
      raw: 23,
      converted: 12,
      assumedFullAssignment: false,
      assumedFullQuiz: false,
      isFixed: false,
      achievable: true,
    });
    expect(res.knownMid2Contribution).toBe(14);
    expect(res.remainingMarksNeeded).toBe(12);
    // Both raw 23 and raw 24 convert to 12/15 -> 2 valid combinations
    expect(res.totalCombinationCount).toBe(2);
    expect(res.curatedCombinations.some((c) => c.writtenExam === 23 && c.convertedExam === 12)).toBe(true);
    expect(res.curatedCombinations.every((c) => c.total === 26)).toBe(true);
  });

  it("returns impossible with max 21.40 when Mid-1=23, target=28, Mid-2 assignment=0 & quiz=0", () => {
    const res = solveKnownMid1({
      mid1: marksForTotal(23),
      target: 28,
      mid2Known: { assignment: 0, quiz: 0 },
    });
    expect(res.status).toBe("not-achievable");
    expect(res.maxAchievableFinalFormatted).toBe("21.40");
    expect(res.maxAchievableMid2Total).toBe(15);
    expect(res.impossibilityReason).toContain("fixed Mid-2 marks");
  });

  it("handles fixed Mid-2 writtenExam in both achievable and impossible cases", () => {
    const achievable = solveKnownMid1({
      mid1: marksForTotal(23),
      target: 25,
      mid2Known: { writtenExam: 24 },
    });
    expect(achievable.status).toBe("achievable");
    expect(achievable.minimumWrittenExam?.isFixed).toBe(true);
    expect(achievable.minimumWrittenExam?.achievable).toBe(true);

    const impossible = solveKnownMid1({
      mid1: marksForTotal(23),
      target: 26,
      mid2Known: { writtenExam: 10 },
    });
    expect(impossible.status).toBe("not-achievable");
    expect(impossible.minimumWrittenExam?.isFixed).toBe(true);
    expect(impossible.minimumWrittenExam?.achievable).toBe(false);
  });

  it("enforces whole-marks mode accurately while allowing odd raw written marks", () => {
    const res = solveKnownMid1({
      mid1: { writtenExam: 22, assignment: 4, quiz: 8 }, // 23
      target: 25,
      wholeMarksOnly: true,
    });
    expect(res.requiredMid2Total).toBe(26);
    expect(res.curatedCombinations.every((c) => Number.isInteger(c.convertedExam))).toBe(true);
    expect(res.curatedCombinations.every((c) => Number.isInteger(c.assignment))).toBe(true);
    expect(res.curatedCombinations.every((c) => Number.isInteger(c.quiz))).toBe(true);

    // Odd raw written exam IS valid in whole-marks mode because ceil(21/2) = 11 is whole!
    const oddWhole = solveKnownMid1({
      mid1: { writtenExam: 21, assignment: 4, quiz: 8 },
      target: 25,
      wholeMarksOnly: true,
    });
    expect(oddWhole.mid1.convertedExam).toBe(11);
    expect(oddWhole.mid1.total).toBe(23);

    // Reject half assignment / quiz in whole-marks mode
    expect(() =>
      solveKnownMid1({
        mid1: { writtenExam: 22, assignment: 4.5, quiz: 8 },
        target: 25,
        wholeMarksOnly: true,
      }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({
        mid1: { writtenExam: 22, assignment: 4, quiz: 8.5 },
        target: 25,
        wholeMarksOnly: true,
      }),
    ).toThrow(ValidationError);
  });

  it("gives distinct explanations when Mid-1 receives 80% weight", () => {
    const res = solveKnownMid1({ mid1: marksForTotal(25), target: 22 });
    expect(res.higherMidAtRequired).toBe("mid1");
    expect(res.explanation.some((e) => e.detail.includes("Mid-1 (25) receives 80%"))).toBe(true);
  });
});

describe("MarkPilot calculation engine — Mode B target-only solver", () => {
  it("returns only 30/30 at target 30", () => {
    const res = solveTargetOnly({ target: 30 });
    expect(res.status).toBe("feasible");
    expect(res.totalFeasiblePairCount).toBe(1);
    expect(res.suggestions).toHaveLength(1);
    expect(res.suggestions[0]?.mid1Total).toBe(30);
    expect(res.suggestions[0]?.mid2Total).toBe(30);
    expect(res.suggestions[0]?.formattedFinalScore).toBe("30.00");
    expect(res.fewerThanFiveReason).toContain("Only 1 feasible pair");
  });

  it("returns 5 distinct varied pairs at target 25", () => {
    const res = solveTargetOnly({ target: 25 });
    expect(res.status).toBe("feasible");
    expect(res.suggestions).toHaveLength(5);

    const ids = new Set(res.suggestions.map((s) => s.id));
    expect(ids.size).toBe(5);

    for (const pair of res.suggestions) {
      expect(pair.exactFinalScore).toBeGreaterThanOrEqual(25);
      expect(pair.mid1SampleBreakdown.total).toBe(pair.mid1Total);
      expect(pair.mid2SampleBreakdown.total).toBe(pair.mid2Total);
    }

    const categories = res.suggestions.map((s) => s.category);
    expect(categories).toContain("balanced");
    expect(categories).toContain("lower-mid1");
    expect(categories).toContain("lower-mid2");
  });

  it("handles impossible constraints gracefully in target-only mode", () => {
    const res = solveTargetOnly({
      target: 28,
      constraints: { mid1Max: 20, mid2Max: 20 },
    });
    expect(res.status).toBe("no-feasible-combinations");
    expect(res.suggestions).toEqual([]);
    expect(res.totalFeasiblePairCount).toBe(0);
    expect(res.fewerThanFiveReason).toBeTruthy();
  });

  it("respects writtenExamMax constraints using ceil rounding in target-only mode", () => {
    const res = solveTargetOnly({
      target: 20,
      constraints: { writtenExam1Max: 15, writtenExam2Max: 19 },
    });
    expect(res.status).toBe("feasible");
    for (const pair of res.suggestions) {
      expect(pair.mid1SampleBreakdown.writtenExam).toBeLessThanOrEqual(15);
      expect(pair.mid2SampleBreakdown.writtenExam).toBeLessThanOrEqual(19);
      expect(
        convertWrittenExam(pair.mid1SampleBreakdown.writtenExam, DEFAULT_RULES) +
          pair.mid1SampleBreakdown.assignment +
          pair.mid1SampleBreakdown.quiz,
      ).toBe(pair.mid1Total);
      expect(
        convertWrittenExam(pair.mid2SampleBreakdown.writtenExam, DEFAULT_RULES) +
          pair.mid2SampleBreakdown.assignment +
          pair.mid2SampleBreakdown.quiz,
      ).toBe(pair.mid2Total);
    }
  });

  it("handles fewer than 5 but more than 1 feasible pairs", () => {
    const res = solveTargetOnly({ target: 29.5 });
    expect(res.status).toBe("feasible");
    expect(res.suggestions.length).toBeGreaterThan(1);
    expect(res.suggestions.length).toBeLessThanOrEqual(5);
  });

  it("explains fewer than 5 pairs when between 2 and 4 pairs exist", () => {
    const res = solveTargetOnly({ target: 29.9 });
    expect(res.status).toBe("feasible");
    expect(res.suggestions.length).toBe(3);
    expect(res.fewerThanFiveReason).toContain("Only 3 feasible pairs");
  });
});

describe("MarkPilot calculation engine — combinations & pagination", () => {
  it("supports all 5 sort modes and paginates accurately", () => {
    const all = enumerateComponentBreakdowns({
      targetTotal: 25.5,
      rules: DEFAULT_RULES,
      wholeMarksOnly: false,
    });
    expect(all.length).toBeGreaterThan(10);

    const lowWritten = sortBreakdowns(all, "lower-written", DEFAULT_RULES);
    const highWritten = sortBreakdowns(all, "higher-written", DEFAULT_RULES);
    const lowQuiz = sortBreakdowns(all, "lower-quiz", DEFAULT_RULES);
    const lowAssgn = sortBreakdowns(all, "lower-assignment", DEFAULT_RULES);
    const balanced = sortBreakdowns(all, "balanced", DEFAULT_RULES);

    expect(lowWritten[0]!.writtenExam).toBeLessThanOrEqual(highWritten[0]!.writtenExam);
    expect(lowQuiz[0]!.quiz).toBeLessThanOrEqual(lowQuiz[lowQuiz.length - 1]!.quiz);
    expect(lowAssgn[0]!.assignment).toBeLessThanOrEqual(
      lowAssgn[lowAssgn.length - 1]!.assignment,
    );
    expect(balanced[0]!.total).toBe(25.5);

    // Exercise tie-breakers in sorting and NaN target/numeric guards
    const tied = enumerateComponentBreakdowns({
      targetTotal: 15,
      rules: DEFAULT_RULES,
      wholeMarksOnly: false,
    });
    expect(sortBreakdowns(tied, "balanced", DEFAULT_RULES).length).toBe(tied.length);
    expect(sortBreakdowns(tied, "lower-quiz", DEFAULT_RULES).length).toBe(tied.length);
    expect(sortBreakdowns(tied, "lower-assignment", DEFAULT_RULES).length).toBe(tied.length);
    expect(sortBreakdowns(tied, "higher-written", DEFAULT_RULES).length).toBe(tied.length);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22, assignment: 4, quiz: 8 }, target: NaN }),
    ).toThrow(ValidationError);

    const page1 = paginateBreakdowns({
      targetTotal: 25.5,
      rules: DEFAULT_RULES,
      wholeMarksOnly: false,
      sort: "lower-written",
      page: 1,
      pageSize: 5,
    });
    expect(page1.items).toHaveLength(5);
    expect(page1.totalCount).toBe(all.length);
    expect(page1.totalPages).toBe(Math.ceil(all.length / 5));
  });
});

describe("MarkPilot calculation engine — validation errors", () => {
  it("throws typed ValidationError for out-of-range and invalid inputs", () => {
    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: -1, assignment: 4, quiz: 8 }, target: 25 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 31, assignment: 4, quiz: 8 }, target: 25 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22.5, assignment: 4, quiz: 8 }, target: 25 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22, assignment: 6, quiz: 8 }, target: 25 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22, assignment: 4.2, quiz: 8 }, target: 25 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22, assignment: 4, quiz: 11 }, target: 25 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22, assignment: 4, quiz: 8.3 }, target: 25 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22, assignment: 4, quiz: 8 }, target: 31 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({ mid1: { writtenExam: 22, assignment: 4, quiz: 8 }, target: 25.123 }),
    ).toThrow(ValidationError);

    expect(() =>
      solveTargetOnly({ target: 25, constraints: { mid1Max: 35 } }),
    ).toThrow(ValidationError);

    expect(() =>
      solveTargetOnly({ target: 25, constraints: { writtenExam1Max: 35 } }),
    ).toThrow(ValidationError);

    expect(() =>
      solveKnownMid1({
        mid1: NaN as unknown as MidMarks,
        target: 25,
      }),
    ).toThrow(ValidationError);
  });
});

describe("MarkPilot calculation engine — fast-check property tests", () => {
  const halfTotalArb = fc.integer({ min: 0, max: 60 }).map((n) => n / 2);
  const targetArb = fc.integer({ min: 0, max: 3000 }).map((n) => n / 100);

  it("is symmetric in Mid-1 and Mid-2", () => {
    fc.assert(
      fc.property(halfTotalArb, halfTotalArb, (a, b) => {
        const ab = computeFinalFromTotals(a, b);
        const ba = computeFinalFromTotals(b, a);
        expect(ab.exactScoreScaled).toBe(ba.exactScoreScaled);
        expect(ab.formattedScore).toBe(ba.formattedScore);
      }),
    );
  });

  it("is monotonic in both mids", () => {
    fc.assert(
      fc.property(halfTotalArb, halfTotalArb, halfTotalArb, (a, b, c) => {
        const low = Math.min(b, c);
        const high = Math.max(b, c);
        expect(computeFinalFromTotals(a, high).exactScoreScaled).toBeGreaterThanOrEqual(
          computeFinalFromTotals(a, low).exactScoreScaled,
        );
      }),
    );
  });

  it("agrees with closed-form oracle and guarantees minimality", () => {
    fc.assert(
      fc.property(halfTotalArb, targetArb, (mid1Total, target) => {
        const oracle = closedFormRequiredMid2(mid1Total, target);
        const result = solveKnownMid1({ mid1: marksForTotal(mid1Total), target });

        if (oracle > 30 + 1e-9) {
          expect(result.status).toBe("not-achievable");
          expect(result.requiredMid2Total).toBeNull();
        } else {
          const roundedUp = Math.max(0, Math.ceil((oracle - 1e-9) * 2) / 2);
          if (roundedUp > 30) {
            expect(result.status).toBe("not-achievable");
          } else {
            expect(result.requiredMid2Total).not.toBeNull();
            expect(result.requiredMid2Total).toBe(roundedUp);

            // Exact score at requiredMid2Total meets or exceeds target.
            const achieved = computeFinalFromTotals(mid1Total, result.requiredMid2Total!);
            expect(achieved.exactScoreScaled).toBeGreaterThanOrEqual(
              Math.round(target * 10000),
            );

            // One step lower strictly fails to reach target.
            if (result.requiredMid2Total! > 0) {
              const lower = computeFinalFromTotals(mid1Total, result.requiredMid2Total! - 0.5);
              expect(lower.exactScoreScaled).toBeLessThan(Math.round(target * 10000));
            }
          }
        }
      }),
    );
  });

  it("produces valid breakdowns matching component caps and total", () => {
    fc.assert(
      fc.property(halfTotalArb, fc.boolean(), (total, wholeOnly) => {
        const effectiveTotal = wholeOnly ? Math.floor(total) : total;
        const breakdowns = enumerateComponentBreakdowns({
          targetTotal: effectiveTotal,
          rules: DEFAULT_RULES,
          wholeMarksOnly: wholeOnly,
        });
        expect(breakdowns.length).toBeGreaterThan(0);
        for (const b of breakdowns.slice(0, 10)) {
          expect(b.writtenExam).toBeGreaterThanOrEqual(0);
          expect(b.writtenExam).toBeLessThanOrEqual(30);
          expect(b.assignment).toBeGreaterThanOrEqual(0);
          expect(b.assignment).toBeLessThanOrEqual(5);
          expect(b.quiz).toBeGreaterThanOrEqual(0);
          expect(b.quiz).toBeLessThanOrEqual(10);
          expect(convertWrittenExam(b.writtenExam, DEFAULT_RULES) + b.assignment + b.quiz).toBeCloseTo(
            effectiveTotal,
            6,
          );
          if (wholeOnly) {
            expect(Number.isInteger(b.convertedExam)).toBe(true);
            expect(Number.isInteger(b.assignment)).toBe(true);
            expect(Number.isInteger(b.quiz)).toBe(true);
          }
        }
      }),
    );
  });
});
