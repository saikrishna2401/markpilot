import {
  computeFinalScore,
  computeMidTotal,
  convertWrittenExam,
  DEFAULT_RULES,
  formatMark,
  formatScore,
  solveKnownMid1,
  type AchievabilityStatus,
  type MidMarks,
} from "@/lib/engine";

export interface RawMidEntry {
  writtenExam: number | null;
  assignment: number | null;
  quiz: number | null;
}

export interface SubjectWithMarks {
  id: string;
  name: string;
  targetScore: number;
  notes: string;
  createdAt: string;
  updatedAt: string;
  mid1: RawMidEntry;
  mid2: RawMidEntry;
}

export type SubjectDerivedStatus =
  | AchievabilityStatus
  | "completed"
  | "incomplete";

export interface SubjectSummary {
  id: string;
  name: string;
  targetScore: number;
  notes: string;
  mid1: RawMidEntry;
  mid2: RawMidEntry;
  mid1Complete: boolean;
  mid2Complete: boolean;
  mid1Total: number | null;
  mid2Total: number | null;
  mid1ConvertedExam: number | null;
  mid2ConvertedExam: number | null;
  finalScore: number | null;
  finalScoreFormatted: string | null;
  /** Score included in dashboard/performance average (final if both complete, Mid-1 total if provisional). */
  effectiveScore: number | null;
  isProvisional: boolean;
  requiredMid2Total: number | null;
  status: SubjectDerivedStatus;
  statusLabel: string;
  higherMid: "mid1" | "mid2" | "equal" | null;
  gapToTarget: number | null;
}

export interface AcademicOverview {
  subjects: SubjectSummary[];
  subjectCount: number;
  includedCount: number;
  provisionalCount: number;
  completedCount: number;
  incompleteCount: number;
  achievableCount: number;
  attentionCount: number;
  currentAverage: number | null;
  currentAverageFormatted: string;
  targetAverage: number;
  improvementNeeded: number | null;
  highestScore: { subjectName: string; score: number; isProvisional: boolean } | null;
  lowestScore: { subjectName: string; score: number; isProvisional: boolean } | null;
}

function isMidComplete(entry: RawMidEntry): entry is MidMarks {
  return (
    entry.writtenExam !== null &&
    entry.assignment !== null &&
    entry.quiz !== null
  );
}

export function deriveSubjectSummary(
  subject: SubjectWithMarks,
  wholeMarksOnly = false,
): SubjectSummary {
  const m1Complete = isMidComplete(subject.mid1);
  const m2Complete = isMidComplete(subject.mid2);

  const mid1Total = m1Complete
    ? computeMidTotal(subject.mid1 as MidMarks, DEFAULT_RULES, false)
    : null;
  const mid2Total = m2Complete
    ? computeMidTotal(subject.mid2 as MidMarks, DEFAULT_RULES, false)
    : null;

  const mid1ConvertedExam =
    subject.mid1.writtenExam !== null
      ? convertWrittenExam(subject.mid1.writtenExam, DEFAULT_RULES)
      : null;
  const mid2ConvertedExam =
    subject.mid2.writtenExam !== null
      ? convertWrittenExam(subject.mid2.writtenExam, DEFAULT_RULES)
      : null;

  // Case 1: Both mids complete
  if (m1Complete && m2Complete) {
    const finalRes = computeFinalScore(
      subject.mid1 as MidMarks,
      subject.mid2 as MidMarks,
      DEFAULT_RULES,
      false,
    );
    const met = finalRes.exactScoreScaled >= Math.round(subject.targetScore * 10000);
    return {
      id: subject.id,
      name: subject.name,
      targetScore: subject.targetScore,
      notes: subject.notes,
      mid1: subject.mid1,
      mid2: subject.mid2,
      mid1Complete: true,
      mid2Complete: true,
      mid1Total,
      mid2Total,
      mid1ConvertedExam,
      mid2ConvertedExam,
      finalScore: finalRes.exactScore,
      finalScoreFormatted: finalRes.formattedScore,
      effectiveScore: finalRes.exactScore,
      isProvisional: false,
      requiredMid2Total: null,
      status: met ? "already-secured" : "completed",
      statusLabel: met ? "Target met" : "Completed",
      higherMid: finalRes.higherMid,
      gapToTarget: subject.targetScore - finalRes.exactScore,
    };
  }

  // Case 2: Mid-1 complete only -> Provisional score & Mode A plan
  if (m1Complete && !m2Complete) {
    const knownMid2 = {
      ...(subject.mid2.writtenExam !== null ? { writtenExam: subject.mid2.writtenExam } : {}),
      ...(subject.mid2.assignment !== null ? { assignment: subject.mid2.assignment } : {}),
      ...(subject.mid2.quiz !== null ? { quiz: subject.mid2.quiz } : {}),
    };

    const plan = solveKnownMid1({
      mid1: subject.mid1 as MidMarks,
      target: subject.targetScore,
      mid2Known: knownMid2,
      wholeMarksOnly:
        wholeMarksOnly &&
        Number.isInteger(subject.mid1.assignment ?? 0) &&
        Number.isInteger(subject.mid1.quiz ?? 0),
    });

    const labelMap: Record<AchievabilityStatus, string> = {
      "already-secured": "Already secured",
      achievable: `Needs ${formatMark(plan.requiredMid2Total ?? 0)}/30`,
      "high-effort": `High effort (${formatMark(plan.requiredMid2Total ?? 0)}/30)`,
      "not-achievable": "Not achievable",
    };

    return {
      id: subject.id,
      name: subject.name,
      targetScore: subject.targetScore,
      notes: subject.notes,
      mid1: subject.mid1,
      mid2: subject.mid2,
      mid1Complete: true,
      mid2Complete: false,
      mid1Total,
      mid2Total: null,
      mid1ConvertedExam,
      mid2ConvertedExam,
      finalScore: null,
      finalScoreFormatted: null,
      effectiveScore: mid1Total,
      isProvisional: true,
      requiredMid2Total: plan.requiredMid2Total,
      status: plan.status,
      statusLabel: labelMap[plan.status],
      higherMid: plan.higherMidAtRequired,
      gapToTarget: mid1Total !== null ? subject.targetScore - mid1Total : null,
    };
  }

  // Case 3: No complete mid (exclude from average; never treat missing marks as zero)
  return {
    id: subject.id,
    name: subject.name,
    targetScore: subject.targetScore,
    notes: subject.notes,
    mid1: subject.mid1,
    mid2: subject.mid2,
    mid1Complete: m1Complete,
    mid2Complete: m2Complete,
    mid1Total,
    mid2Total,
    mid1ConvertedExam,
    mid2ConvertedExam,
    finalScore: null,
    finalScoreFormatted: null,
    effectiveScore: null,
    isProvisional: false,
    requiredMid2Total: null,
    status: "incomplete",
    statusLabel: "Marks pending",
    higherMid: null,
    gapToTarget: null,
  };
}

export function buildAcademicOverview(
  rawSubjects: SubjectWithMarks[],
  targetAverage: number,
  wholeMarksOnly = false,
): AcademicOverview {
  const subjects = rawSubjects.map((s) => deriveSubjectSummary(s, wholeMarksOnly));
  const included = subjects.filter((s) => s.effectiveScore !== null);
  const provisional = included.filter((s) => s.isProvisional);
  const completed = subjects.filter((s) => !s.isProvisional && s.finalScore !== null);
  const incomplete = subjects.filter((s) => s.effectiveScore === null);

  const achievableCount = subjects.filter(
    (s) => s.status === "already-secured" || s.status === "achievable",
  ).length;
  const attentionCount = subjects.filter(
    (s) =>
      s.status === "high-effort" ||
      s.status === "not-achievable" ||
      (s.status === "completed" && (s.gapToTarget ?? 0) > 0),
  ).length;

  const currentAverage =
    included.length > 0
      ? included.reduce((acc, s) => acc + (s.effectiveScore ?? 0), 0) / included.length
      : null;

  let highestScore: AcademicOverview["highestScore"] = null;
  let lowestScore: AcademicOverview["lowestScore"] = null;

  for (const s of included) {
    const score = s.effectiveScore!;
    if (!highestScore || score > highestScore.score) {
      highestScore = { subjectName: s.name, score, isProvisional: s.isProvisional };
    }
    if (!lowestScore || score < lowestScore.score) {
      lowestScore = { subjectName: s.name, score, isProvisional: s.isProvisional };
    }
  }

  return {
    subjects,
    subjectCount: subjects.length,
    includedCount: included.length,
    provisionalCount: provisional.length,
    completedCount: completed.length,
    incompleteCount: incomplete.length,
    achievableCount,
    attentionCount,
    currentAverage,
    currentAverageFormatted: currentAverage !== null ? formatScore(currentAverage) : "—",
    targetAverage,
    improvementNeeded:
      currentAverage !== null ? Math.max(0, targetAverage - currentAverage) : null,
    highestScore,
    lowestScore,
  };
}
