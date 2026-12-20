export type PlanningMode = "known-mid1" | "target-only";

export type MidMarks = {
  /** Raw written exam marks out of 30. */
  writtenExam: number;
  /** Assignment marks out of 5. */
  assignment: number;
  /** Quiz marks out of 10. */
  quiz: number;
};

export type KnownMidMarks = Partial<MidMarks>;

export type HigherMidLabel = "mid1" | "mid2" | "equal";

export type AchievabilityStatus =
  | "already-secured"
  | "achievable"
  | "high-effort"
  | "not-achievable";

export type TargetOnlyStatus = "feasible" | "no-feasible-combinations";

export type CombinationSort =
  | "lower-written"
  | "balanced"
  | "lower-quiz"
  | "lower-assignment"
  | "higher-written";

export type PairCategory =
  | "balanced"
  | "lower-mid1"
  | "lower-mid2"
  | "mid1-focused"
  | "mid2-focused"
  | "alternative";

export interface ExplanationStep {
  title: string;
  detail: string;
  formula?: string;
}

export interface ComponentBreakdown {
  /** Raw written exam marks out of 30. */
  writtenExam: number;
  /** Converted written exam marks out of 15. */
  convertedExam: number;
  /** Assignment marks out of 5. */
  assignment: number;
  /** Quiz marks out of 10. */
  quiz: number;
  /** Exact mid total out of 30. */
  total: number;
}

export interface PaginatedCombinations {
  items: ComponentBreakdown[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  sort: CombinationSort;
  sortDescription: string;
}

export interface FinalScoreResult {
  mid1Total: number;
  mid2Total: number;
  mid1ConvertedExam: number;
  mid2ConvertedExam: number;
  higherMid: HigherMidLabel;
  higherMidTotal: number;
  lowerMidTotal: number;
  higherContribution: number;
  lowerContribution: number;
  /** Exact final score (out of 30) represented numerically without rounding before comparison. */
  exactScore: number;
  /** Exact integer scaled by 10,000 for lossless equality/ordering checks. */
  exactScoreScaled: number;
  /** Formatted string with 2 decimal places (e.g., "25.00"). */
  formattedScore: string;
  explanation: ExplanationStep[];
}

export interface SolveKnownMid1Input {
  mid1: MidMarks;
  target: number;
  mid2Known?: KnownMidMarks;
  wholeMarksOnly?: boolean;
}

export interface KnownMid1Result {
  engineVersion: string;
  mode: "known-mid1";
  wholeMarksOnly: boolean;
  mid1: ComponentBreakdown;
  mid2Known: KnownMidMarks;
  target: number;
  formattedTarget: string;
  status: AchievabilityStatus;
  statusMessage: string;
  /** Minimum feasible Mid-2 total needed to meet/exceed target, or null if impossible. */
  requiredMid2Total: number | null;
  /** Achieved final score when Mid-2 equals requiredMid2Total (or null if impossible). */
  projectedFinalScore: number | null;
  projectedFinalFormatted: string | null;
  higherMidAtRequired: HigherMidLabel | null;
  /** Known sum of fixed Mid-2 components (using converted exam mark). */
  knownMid2Contribution: number;
  /** Additional Mid-2 marks still needed after known Mid-2 components, or null if impossible. */
  remainingMarksNeeded: number | null;
  /** Minimum raw written exam marks needed (out of 30) when other components are fixed or assumed full. */
  minimumWrittenExam: {
    raw: number;
    converted: number;
    assumedFullAssignment: boolean;
    assumedFullQuiz: boolean;
    isFixed: boolean;
    achievable: boolean;
  } | null;
  /** Maximum achievable Mid-2 total under active constraints. */
  maxAchievableMid2Total: number;
  /** Maximum achievable final score out of 30 under active constraints. */
  maxAchievableFinalScore: number;
  maxAchievableFinalFormatted: string;
  /** Shortfall from target if impossible, otherwise 0. */
  shortfall: number;
  shortfallFormatted: string;
  /** Reason if target is impossible. */
  impossibilityReason: string | null;
  /** Up to four curated distinct Mid-2 component combinations for requiredMid2Total. */
  curatedCombinations: ComponentBreakdown[];
  /** Total number of valid Mid-2 component combinations for requiredMid2Total. */
  totalCombinationCount: number;
  /** Plain-language calculation steps generated from this exact result. */
  explanation: ExplanationStep[];
}

export interface TargetOnlyConstraints {
  /** Maximum allowed Mid-1 total (0–30). */
  mid1Max?: number;
  /** Maximum allowed Mid-2 total (0–30). */
  mid2Max?: number;
  /** Preferred maximum raw written exam marks in Mid-1 (0–30). */
  writtenExam1Max?: number;
  /** Preferred maximum raw written exam marks in Mid-2 (0–30). */
  writtenExam2Max?: number;
}

export interface SolveTargetOnlyInput {
  target: number;
  wholeMarksOnly?: boolean;
  constraints?: TargetOnlyConstraints;
}

export interface TargetOnlyPair {
  id: string;
  category: PairCategory;
  categoryLabel: string;
  tradeOff: string;
  mid1Total: number;
  mid2Total: number;
  higherMid: HigherMidLabel;
  higherMidTotal: number;
  lowerMidTotal: number;
  exactFinalScore: number;
  formattedFinalScore: string;
  overshoot: number;
  formattedOvershoot: string;
  mid1SampleBreakdown: ComponentBreakdown;
  mid2SampleBreakdown: ComponentBreakdown;
  mid1CombinationCount: number;
  mid2CombinationCount: number;
}

export interface TargetOnlyResult {
  engineVersion: string;
  mode: "target-only";
  wholeMarksOnly: boolean;
  target: number;
  formattedTarget: string;
  constraints: TargetOnlyConstraints;
  status: TargetOnlyStatus;
  statusMessage: string;
  totalFeasiblePairCount: number;
  suggestions: TargetOnlyPair[];
  fewerThanFiveReason: string | null;
  explanation: ExplanationStep[];
}

export class ValidationError extends Error {
  public readonly field: string;
  public readonly userMessage: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = "ValidationError";
    this.field = field;
    this.userMessage = message;
  }
}
