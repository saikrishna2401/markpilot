"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  ListFilter,
  RotateCcw,
} from "lucide-react";
import {
  convertWrittenExam,
  DEFAULT_RULES,
  formatMark,
  formatScore,
  hasAtMostDecimals,
  isOnGrid,
  parseStrictDecimal,
  solveKnownMid1,
  solveTargetOnly,
  ValidationError,
  type KnownMid1Result,
  type KnownMidMarks,
  type PlanningMode,
  type TargetOnlyPair,
  type TargetOnlyResult,
} from "@/lib/engine";
import { useStore } from "@/components/shared/store-provider";
import { CombinationsDialog } from "./combinations-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { StatusBadge } from "@/components/shared/status-badge";
import { ScoreCompositionBar } from "@/components/shared/score-composition-bar";
import { WeightedResultStrip } from "@/components/shared/weighted-result-strip";
import { cn } from "@/lib/utils";

export interface CalculatorSubjectOption {
  id: string;
  name: string;
  targetScore: number;
  mid1?: {
    writtenExam: number | null;
    assignment: number | null;
    quiz: number | null;
  };
  mid2?: {
    writtenExam: number | null;
    assignment: number | null;
    quiz: number | null;
  };
}

export interface MarksCalculatorProps {
  /** Whether the user is authenticated and allowed to save calculations. */
  canSave?: boolean;
  /** Available subjects for saving calculations (authenticated mode). */
  subjects?: CalculatorSubjectOption[];
  /** Optional pre-selected subject ID. */
  initialSubjectId?: string | null;
  /** Optional initial values (e.g., from a subject detail page). */
  initialMid1?: {
    writtenExam?: string;
    assignment?: string;
    quiz?: string;
  };
  initialMid2Known?: {
    writtenExam?: string;
    assignment?: string;
    quiz?: string;
  };
  initialTarget?: string;
  initialWholeMarksOnly?: boolean;
  /** Show compact guest notice when not signed in. */
  isGuest?: boolean;
}

function validateComponentInput(
  raw: string,
  max: number,
  step: number,
  label: string,
  required: boolean,
  wholeMarksOnly: boolean,
  isWrittenExam = false,
): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return required ? { error: `Enter ${label.toLowerCase()} marks.` } : {};
  }
  const parsed = parseStrictDecimal(trimmed);
  if (parsed === null) {
    return { error: `Enter a valid number for ${label.toLowerCase()}.` };
  }
  if (parsed < 0 || parsed > max) {
    return {
      error: isWrittenExam
        ? `Written exam marks must be between 0 and ${max}.`
        : `Enter ${label.toLowerCase()} marks from 0 to ${max}.`,
    };
  }
  if (!isOnGrid(parsed, step)) {
    return {
      error: isWrittenExam
        ? "Use whole raw written exam marks."
        : wholeMarksOnly
          ? "Use whole marks in whole-marks mode."
          : "Use whole or half marks.",
    };
  }
  return { value: parsed };
}

function validateTargetInput(raw: string): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === "") {
    return { error: "Enter a target between 0 and 30." };
  }
  const parsed = parseStrictDecimal(trimmed);
  if (parsed === null || parsed < 0 || parsed > 30) {
    return { error: "Enter a target between 0 and 30." };
  }
  if (!hasAtMostDecimals(parsed, DEFAULT_RULES.targetMaxDecimals)) {
    return { error: "Use at most 2 decimal places." };
  }
  return { value: parsed };
}

function validateOptionalConstraint(
  raw: string,
  max: number,
  label: string,
): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (trimmed === "") return {};
  const parsed = parseStrictDecimal(trimmed);
  if (parsed === null || parsed < 0 || parsed > max) {
    return { error: `${label} must be between 0 and ${max}.` };
  }
  return { value: parsed };
}

export function MarksCalculator({
  canSave = false,
  subjects = [],
  initialSubjectId = null,
  initialMid1,
  initialMid2Known,
  initialTarget = "25",
  initialWholeMarksOnly = false,
  isGuest = false,
}: MarksCalculatorProps) {
  const { saveCalculation } = useStore();
  const [mode, setMode] = useState<PlanningMode>("known-mid1");
  const [wholeMarksOnly, setWholeMarksOnly] = useState(initialWholeMarksOnly);
  const [target, setTarget] = useState(initialTarget);
  const [subjectId, setSubjectId] = useState<string>(initialSubjectId ?? "");
  const [saveLabel, setSaveLabel] = useState("");

  // Mode A inputs (blank = not entered, never zero)
  const [m1Written, setM1Written] = useState(initialMid1?.writtenExam ?? "22");
  const [m1Assignment, setM1Assignment] = useState(initialMid1?.assignment ?? "4");
  const [m1Quiz, setM1Quiz] = useState(initialMid1?.quiz ?? "8");

  const [m2Written, setM2Written] = useState(initialMid2Known?.writtenExam ?? "");
  const [m2Assignment, setM2Assignment] = useState(initialMid2Known?.assignment ?? "");
  const [m2Quiz, setM2Quiz] = useState(initialMid2Known?.quiz ?? "");
  const [showKnownMid2, setShowKnownMid2] = useState(
    Boolean(
      initialMid2Known?.writtenExam ||
        initialMid2Known?.assignment ||
        initialMid2Known?.quiz,
    ),
  );

  // Mode B optional constraints
  const [showConstraints, setShowConstraints] = useState(false);
  const [written1Max, setWritten1Max] = useState("");
  const [written2Max, setWritten2Max] = useState("");

  // UI state
  const [expandedPairId, setExpandedPairId] = useState<string | null>(null);
  const [selectedPairId, setSelectedPairId] = useState<string | null>(null);
  const [combinationsOpen, setCombinationsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  );

  const componentStep = wholeMarksOnly ? 1 : DEFAULT_RULES.componentStep;
  const rawExamStep = 1;

  // Live local calculation
  const computed = useMemo<{
    errors: Record<string, string>;
    modeAResult: KnownMid1Result | null;
    modeBResult: TargetOnlyResult | null;
    knownMid2Obj: KnownMidMarks;
    validTarget: number | null;
  }>(() => {
    const errors: Record<string, string> = {};
    const tCheck = validateTargetInput(target);
    if (tCheck.error) errors.target = tCheck.error;

    if (mode === "known-mid1") {
      const w1 = validateComponentInput(
        m1Written,
        DEFAULT_RULES.maxWrittenExam,
        rawExamStep,
        "Written exam",
        true,
        wholeMarksOnly,
        true,
      );
      const a1 = validateComponentInput(
        m1Assignment,
        DEFAULT_RULES.maxAssignment,
        componentStep,
        "Assignment",
        true,
        wholeMarksOnly,
      );
      const q1 = validateComponentInput(
        m1Quiz,
        DEFAULT_RULES.maxQuiz,
        componentStep,
        "Quiz",
        true,
        wholeMarksOnly,
      );

      if (w1.error) errors.m1Written = w1.error;
      if (a1.error) errors.m1Assignment = a1.error;
      if (q1.error) errors.m1Quiz = q1.error;

      const w2 = validateComponentInput(
        m2Written,
        DEFAULT_RULES.maxWrittenExam,
        rawExamStep,
        "Mid-2 written exam",
        false,
        wholeMarksOnly,
        true,
      );
      const a2 = validateComponentInput(
        m2Assignment,
        DEFAULT_RULES.maxAssignment,
        componentStep,
        "Mid-2 assignment",
        false,
        wholeMarksOnly,
      );
      const q2 = validateComponentInput(
        m2Quiz,
        DEFAULT_RULES.maxQuiz,
        componentStep,
        "Mid-2 quiz",
        false,
        wholeMarksOnly,
      );

      if (w2.error) errors.m2Written = w2.error;
      if (a2.error) errors.m2Assignment = a2.error;
      if (q2.error) errors.m2Quiz = q2.error;

      const knownMid2Obj: KnownMidMarks = {
        ...(w2.value !== undefined ? { writtenExam: w2.value } : {}),
        ...(a2.value !== undefined ? { assignment: a2.value } : {}),
        ...(q2.value !== undefined ? { quiz: q2.value } : {}),
      };

      if (Object.keys(errors).length > 0 || tCheck.value === undefined) {
        return {
          errors,
          modeAResult: null,
          modeBResult: null,
          knownMid2Obj,
          validTarget: tCheck.value ?? null,
        };
      }

      try {
        const res = solveKnownMid1({
          mid1: {
            writtenExam: w1.value!,
            assignment: a1.value!,
            quiz: q1.value!,
          },
          target: tCheck.value,
          mid2Known: knownMid2Obj,
          wholeMarksOnly,
        });
        return {
          errors: {},
          modeAResult: res,
          modeBResult: null,
          knownMid2Obj,
          validTarget: tCheck.value,
        };
      } catch (err) {
        if (err instanceof ValidationError) {
          errors[err.field] = err.userMessage;
        }
        return {
          errors,
          modeAResult: null,
          modeBResult: null,
          knownMid2Obj,
          validTarget: tCheck.value,
        };
      }
    }

    // Mode B
    const c1 = validateOptionalConstraint(written1Max, 30, "Mid-1 exam max");
    const c2 = validateOptionalConstraint(written2Max, 30, "Mid-2 exam max");
    if (c1.error) errors.written1Max = c1.error;
    if (c2.error) errors.written2Max = c2.error;

    if (Object.keys(errors).length > 0 || tCheck.value === undefined) {
      return {
        errors,
        modeAResult: null,
        modeBResult: null,
        knownMid2Obj: {},
        validTarget: tCheck.value ?? null,
      };
    }

    const res = solveTargetOnly({
      target: tCheck.value,
      wholeMarksOnly,
      constraints: {
        ...(c1.value !== undefined ? { writtenExam1Max: c1.value } : {}),
        ...(c2.value !== undefined ? { writtenExam2Max: c2.value } : {}),
      },
    });
    return {
      errors: {},
      modeAResult: null,
      modeBResult: res,
      knownMid2Obj: {},
      validTarget: tCheck.value,
    };
  }, [
    mode,
    target,
    m1Written,
    m1Assignment,
    m1Quiz,
    m2Written,
    m2Assignment,
    m2Quiz,
    written1Max,
    written2Max,
    wholeMarksOnly,
    componentStep,
    rawExamStep,
  ]);

  const m1ConvertedPreview = useMemo(() => {
    const parsed = parseStrictDecimal(m1Written);
    if (parsed === null || parsed < 0 || parsed > 30) return null;
    return formatMark(convertWrittenExam(parsed, DEFAULT_RULES));
  }, [m1Written]);

  const m2ConvertedPreview = useMemo(() => {
    const parsed = parseStrictDecimal(m2Written);
    if (parsed === null || parsed < 0 || parsed > 30) return null;
    return formatMark(convertWrittenExam(parsed, DEFAULT_RULES));
  }, [m2Written]);

  const handleReset = () => {
    setSaveMessage(null);
    setTarget("25");
    setWholeMarksOnly(false);
    setM1Written("");
    setM1Assignment("");
    setM1Quiz("");
    setM2Written("");
    setM2Assignment("");
    setM2Quiz("");
    setWritten1Max("");
    setWritten2Max("");
    setExpandedPairId(null);
    setSelectedPairId(null);
    setSaveLabel("");
  };

  const handleSelectPairForPlanner = (pair: TargetOnlyPair) => {
    setM1Written(formatMark(pair.mid1SampleBreakdown.writtenExam));
    setM1Assignment(formatMark(pair.mid1SampleBreakdown.assignment));
    setM1Quiz(formatMark(pair.mid1SampleBreakdown.quiz));
    setM2Written("");
    setM2Assignment("");
    setM2Quiz("");
    setSelectedPairId(pair.id);
    setMode("known-mid1");
    setSaveMessage({
      type: "ok",
      text: `Loaded calculated combination ${formatMark(pair.mid1Total)} / ${formatMark(pair.mid2Total)} into the planner. It has not been saved as actual marks.`,
    });
  };

  const handleSubjectPick = (id: string) => {
    setSubjectId(id);
    const chosen = subjects.find((s) => s.id === id);
    if (!chosen) return;
    setTarget(formatScore(chosen.targetScore).replace(/\.00$/, ""));
    if (chosen.mid1) {
      setM1Written(
        chosen.mid1.writtenExam !== null ? formatMark(chosen.mid1.writtenExam) : "",
      );
      setM1Assignment(
        chosen.mid1.assignment !== null ? formatMark(chosen.mid1.assignment) : "",
      );
      setM1Quiz(chosen.mid1.quiz !== null ? formatMark(chosen.mid1.quiz) : "");
    }
    if (chosen.mid2) {
      const hasAny =
        chosen.mid2.writtenExam !== null ||
        chosen.mid2.assignment !== null ||
        chosen.mid2.quiz !== null;
      setShowKnownMid2(hasAny);
      setM2Written(
        chosen.mid2.writtenExam !== null ? formatMark(chosen.mid2.writtenExam) : "",
      );
      setM2Assignment(
        chosen.mid2.assignment !== null ? formatMark(chosen.mid2.assignment) : "",
      );
      setM2Quiz(chosen.mid2.quiz !== null ? formatMark(chosen.mid2.quiz) : "");
    }
  };

  const handleSave = async () => {
    setSaveMessage(null);
    if (mode === "known-mid1" && !computed.modeAResult) return;
    if (mode === "target-only" && !computed.modeBResult) return;

    setSaving(true);
    try {
      const payload =
        mode === "known-mid1"
          ? {
              mode: "known-mid1" as const,
              subjectId: subjectId || null,
              label: saveLabel.trim(),
              wholeMarksOnly,
              target: computed.modeAResult!.target,
              mid1: {
                writtenExam: computed.modeAResult!.mid1.writtenExam,
                assignment: computed.modeAResult!.mid1.assignment,
                quiz: computed.modeAResult!.mid1.quiz,
              },
              mid2Known: computed.knownMid2Obj,
            }
          : {
              mode: "target-only" as const,
              subjectId: subjectId || null,
              label: saveLabel.trim(),
              wholeMarksOnly,
              target: computed.modeBResult!.target,
              constraints: computed.modeBResult!.constraints,
            };

      const res = saveCalculation(payload);
      setSaveMessage({
        type: res.ok ? "ok" : "err",
        text: res.message ?? (res.ok ? "Saved." : "Couldn’t save calculation."),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Mode switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Planning mode"
          className="inline-flex w-full sm:w-auto rounded-lg border border-border bg-surface-muted p-1"
        >
          <button
            type="button"
            role="tab"
            id="tab-known-mid1"
            aria-selected={mode === "known-mid1"}
            aria-controls="panel-known-mid1"
            onClick={() => {
              setMode("known-mid1");
              setSaveMessage(null);
            }}
            className={cn(
              "flex-1 sm:flex-initial min-h-[40px] whitespace-nowrap rounded-md px-2.5 sm:px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
              mode === "known-mid1"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink",
            )}
          >
            I know Mid-1
          </button>
          <button
            type="button"
            role="tab"
            id="tab-target-only"
            aria-selected={mode === "target-only"}
            aria-controls="panel-target-only"
            onClick={() => {
              setMode("target-only");
              setSaveMessage(null);
            }}
            className={cn(
              "flex-1 sm:flex-initial min-h-[40px] whitespace-nowrap rounded-md px-2.5 sm:px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
              mode === "target-only"
                ? "bg-surface text-ink shadow-xs"
                : "text-ink-muted hover:text-ink",
            )}
          >
            I know my target
          </button>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
          {canSave && (
            <Button
              size="sm"
              onClick={handleSave}
              disabled={
                saving ||
                (mode === "known-mid1" ? !computed.modeAResult : !computed.modeBResult)
              }
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              {saving ? "Saving…" : "Save calculation"}
            </Button>
          )}
        </div>
      </div>

      {isGuest && (
        <p className="rounded-lg border border-border bg-surface-muted/60 px-3.5 py-2.5 text-xs text-ink-muted">
          Data stays in this browser and is not synced across devices. Calculations are saved
          only when you click <strong>Save calculation</strong>.
        </p>
      )}

      {saveMessage && (
        <div
          role="status"
          className={cn(
            "rounded-lg border px-3.5 py-2.5 text-sm",
            saveMessage.type === "ok"
              ? "border-success/30 bg-success-tint text-success"
              : "border-danger/30 bg-danger-tint text-danger",
          )}
        >
          {saveMessage.text}
        </div>
      )}

      {/* Side-by-side layout on wide screens, stacked on mobile & tablet */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12 items-start">
        {/* Input panel */}
        <Card className="min-w-0 lg:col-span-5">
          <CardContent className="p-4 sm:p-5 space-y-5">
            {canSave && subjects.length > 0 && (
              <div className="space-y-1.5">
                <Label htmlFor="calc-subject">Subject (optional)</Label>
                <select
                  id="calc-subject"
                  value={subjectId}
                  onChange={(e) => handleSubjectPick(e.target.value)}
                  className="flex min-h-[44px] w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <option value="">General calculation (no subject)</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Target input (shared across modes) */}
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="calc-target">Target final score (out of 30)</Label>
                <span className="text-xs text-ink-muted tabular-nums">Up to 2 decimals</span>
              </div>
              <div className="flex items-center gap-3 min-w-0">
                <Input
                  id="calc-target"
                  inputMode="decimal"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  aria-invalid={Boolean(computed.errors.target)}
                  aria-describedby={computed.errors.target ? "calc-target-err" : undefined}
                  className="w-24 sm:w-28 shrink-0 tabular-nums font-medium"
                  placeholder="25.00"
                />
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={0.5}
                  value={
                    computed.validTarget !== null && !computed.errors.target
                      ? computed.validTarget
                      : 25
                  }
                  onChange={(e) => setTarget(e.target.value)}
                  aria-label="Target final score slider"
                  className="h-2 min-w-0 flex-1 accent-[var(--primary)] cursor-pointer"
                />
              </div>
              {computed.errors.target && (
                <p id="calc-target-err" className="text-xs text-danger">
                  {computed.errors.target}
                </p>
              )}
            </div>

            {mode === "known-mid1" ? (
              <div
                id="panel-known-mid1"
                role="tabpanel"
                aria-labelledby="tab-known-mid1"
                className="space-y-4 border-t border-border pt-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-ink">Mid-1 marks</h3>
                  <p className="text-xs text-ink-muted mt-0.5">
                    Written exam is out of 30, converted to /15 and rounded up when odd.
                  </p>
                </div>

                {/* Mid-1 written exam */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <Label htmlFor="m1-written">Written exam (/30)</Label>
                    <span className="text-xs font-semibold text-accent-ink tabular-nums">
                      {m1ConvertedPreview !== null
                        ? `= ${m1ConvertedPreview}/15`
                        : "Converts to /15"}
                    </span>
                  </div>
                  <Input
                    id="m1-written"
                    inputMode="decimal"
                    value={m1Written}
                    onChange={(e) => setM1Written(e.target.value)}
                    aria-invalid={Boolean(computed.errors.m1Written)}
                    aria-describedby={computed.errors.m1Written ? "m1-written-err" : undefined}
                    className="tabular-nums"
                    placeholder="0–30"
                  />
                  {computed.errors.m1Written && (
                    <p id="m1-written-err" className="text-xs text-danger">
                      {computed.errors.m1Written}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="m1-assignment">Assignment (/5)</Label>
                    <Input
                      id="m1-assignment"
                      inputMode="decimal"
                      value={m1Assignment}
                      onChange={(e) => setM1Assignment(e.target.value)}
                      aria-invalid={Boolean(computed.errors.m1Assignment)}
                      aria-describedby={
                        computed.errors.m1Assignment ? "m1-assignment-err" : undefined
                      }
                      className="tabular-nums"
                      placeholder="0–5"
                    />
                    {computed.errors.m1Assignment && (
                      <p id="m1-assignment-err" className="text-xs text-danger">
                        {computed.errors.m1Assignment}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="m1-quiz">Quiz (/10)</Label>
                    <Input
                      id="m1-quiz"
                      inputMode="decimal"
                      value={m1Quiz}
                      onChange={(e) => setM1Quiz(e.target.value)}
                      aria-invalid={Boolean(computed.errors.m1Quiz)}
                      aria-describedby={computed.errors.m1Quiz ? "m1-quiz-err" : undefined}
                      className="tabular-nums"
                      placeholder="0–10"
                    />
                    {computed.errors.m1Quiz && (
                      <p id="m1-quiz-err" className="text-xs text-danger">
                        {computed.errors.m1Quiz}
                      </p>
                    )}
                  </div>
                </div>

                {/* Optional known Mid-2 components */}
                <div className="border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => setShowKnownMid2((v) => !v)}
                    aria-expanded={showKnownMid2}
                    className="flex w-full min-h-[40px] items-center justify-between text-sm font-medium text-ink hover:text-primary cursor-pointer"
                  >
                    <span>Optional: known Mid-2 marks</span>
                    {showKnownMid2 ? (
                      <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                    )}
                  </button>

                  {showKnownMid2 && (
                    <div className="mt-3 space-y-3">
                      <p className="text-xs text-ink-muted">
                        Leave blank if not entered yet. Enter 0 only if your actual mark is zero.
                      </p>
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between">
                          <Label htmlFor="m2-written">Mid-2 written exam (/30)</Label>
                          {m2ConvertedPreview !== null && (
                            <span className="text-xs font-semibold text-accent-ink tabular-nums">
                              = {m2ConvertedPreview}/15
                            </span>
                          )}
                        </div>
                        <Input
                          id="m2-written"
                          inputMode="decimal"
                          value={m2Written}
                          onChange={(e) => setM2Written(e.target.value)}
                          aria-invalid={Boolean(computed.errors.m2Written)}
                          placeholder="Optional"
                          className="tabular-nums"
                        />
                        {computed.errors.m2Written && (
                          <p className="text-xs text-danger">{computed.errors.m2Written}</p>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="m2-assignment">Assignment (/5)</Label>
                          <Input
                            id="m2-assignment"
                            inputMode="decimal"
                            value={m2Assignment}
                            onChange={(e) => setM2Assignment(e.target.value)}
                            aria-invalid={Boolean(computed.errors.m2Assignment)}
                            placeholder="Optional"
                            className="tabular-nums"
                          />
                          {computed.errors.m2Assignment && (
                            <p className="text-xs text-danger">
                              {computed.errors.m2Assignment}
                            </p>
                          )}
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="m2-quiz">Quiz (/10)</Label>
                          <Input
                            id="m2-quiz"
                            inputMode="decimal"
                            value={m2Quiz}
                            onChange={(e) => setM2Quiz(e.target.value)}
                            aria-invalid={Boolean(computed.errors.m2Quiz)}
                            placeholder="Optional"
                            className="tabular-nums"
                          />
                          {computed.errors.m2Quiz && (
                            <p className="text-xs text-danger">{computed.errors.m2Quiz}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div
                id="panel-target-only"
                role="tabpanel"
                aria-labelledby="tab-target-only"
                className="space-y-3 border-t border-border pt-4"
              >
                <p className="text-sm text-ink-muted">
                  Explore calculated Mid-1 and Mid-2 combinations that reach your target score
                  using the 80/20 rule.
                </p>
                <button
                  type="button"
                  onClick={() => setShowConstraints((v) => !v)}
                  aria-expanded={showConstraints}
                  className="flex w-full min-h-[40px] items-center justify-between text-sm font-medium text-ink hover:text-primary cursor-pointer"
                >
                  <span>Optional: written exam caps</span>
                  {showConstraints ? (
                    <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                  )}
                </button>
                {showConstraints && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1.5">
                      <Label htmlFor="c-w1-max">Max Mid-1 exam (/30)</Label>
                      <Input
                        id="c-w1-max"
                        inputMode="decimal"
                        value={written1Max}
                        onChange={(e) => setWritten1Max(e.target.value)}
                        aria-invalid={Boolean(computed.errors.written1Max)}
                        placeholder="30"
                        className="tabular-nums"
                      />
                      {computed.errors.written1Max && (
                        <p className="text-xs text-danger">{computed.errors.written1Max}</p>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="c-w2-max">Max Mid-2 exam (/30)</Label>
                      <Input
                        id="c-w2-max"
                        inputMode="decimal"
                        value={written2Max}
                        onChange={(e) => setWritten2Max(e.target.value)}
                        aria-invalid={Boolean(computed.errors.written2Max)}
                        placeholder="30"
                        className="tabular-nums"
                      />
                      {computed.errors.written2Max && (
                        <p className="text-xs text-danger">{computed.errors.written2Max}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Whole marks toggle */}
            <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
              <div>
                <Label htmlFor="whole-marks-toggle" className="cursor-pointer">
                  Whole marks only
                </Label>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Limits assignment and quiz to whole marks. Written exam contribution is
                  always whole (odd scores round up).
                </p>
              </div>
              <Switch
                id="whole-marks-toggle"
                checked={wholeMarksOnly}
                onCheckedChange={setWholeMarksOnly}
                ariaLabel="Whole marks only"
              />
            </div>

            {canSave && (
              <div className="space-y-1.5 border-t border-border pt-4">
                <Label htmlFor="save-label">Label when saving (optional)</Label>
                <Input
                  id="save-label"
                  value={saveLabel}
                  onChange={(e) => setSaveLabel(e.target.value)}
                  placeholder="e.g., After Mid-1 quiz update"
                  maxLength={120}
                />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Results panel */}
        <div className="min-w-0 lg:col-span-7 space-y-5" aria-live="polite">
          {mode === "known-mid1" ? (
            computed.modeAResult ? (
              <>
                <Card className="overflow-hidden border-primary/20">
                  <div className="bg-brand-gradient px-5 py-5 text-white">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-medium uppercase tracking-wider text-white/75">
                          Minimum Mid-2 required
                        </p>
                        <div className="flex items-baseline gap-2">
                          <span className="text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums text-white">
                            {computed.modeAResult.requiredMid2Total !== null
                              ? `${formatMark(computed.modeAResult.requiredMid2Total)}`
                              : "—"}
                          </span>
                          <span className="text-xl font-medium text-white/75 tabular-nums">
                            /30
                          </span>
                        </div>
                      </div>
                      <StatusBadge
                        status={computed.modeAResult.status}
                        className="shadow-xs"
                        label={
                          computed.modeAResult.status === "already-secured"
                            ? "Already secured"
                            : computed.modeAResult.status === "achievable"
                              ? "Achievable"
                              : computed.modeAResult.status === "high-effort"
                                ? "High effort"
                                : "Not achievable"
                        }
                      />
                    </div>
                    <p className="mt-3 text-sm text-white/90">
                      {computed.modeAResult.statusMessage}
                    </p>
                  </div>
                  <CardContent className="p-5 space-y-5">

                    {computed.modeAResult.status === "already-secured" && (
                      <p className="rounded-lg border border-success/25 bg-success-tint/60 px-3.5 py-2.5 text-xs text-ink">
                        Your final score can still improve above{" "}
                        <span className="font-semibold tabular-nums">
                          {computed.modeAResult.projectedFinalFormatted}/30
                        </span>{" "}
                        as your Mid-2 marks increase.
                      </p>
                    )}

                    {computed.modeAResult.status === "not-achievable" && (
                      <div className="rounded-lg border border-danger/30 bg-danger-tint/70 p-4 space-y-3">
                        <p className="text-sm text-ink">
                          {computed.modeAResult.impossibilityReason}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
                          <span className="text-ink-muted">
                            Shortfall:{" "}
                            <strong className="text-danger">
                              {computed.modeAResult.shortfallFormatted} marks
                            </strong>
                          </span>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() =>
                              setTarget(computed.modeAResult!.maxAchievableFinalFormatted)
                            }
                          >
                            Use maximum achievable target (
                            {computed.modeAResult.maxAchievableFinalFormatted})
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Key metrics grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <p className="text-xs text-ink-muted">Mid-1 total</p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-ink">
                          {formatMark(computed.modeAResult.mid1.total)}/30
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <p className="text-xs text-ink-muted">Target final</p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-ink">
                          {computed.modeAResult.formattedTarget}/30
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <p className="text-xs text-ink-muted">Max achievable</p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-ink">
                          {computed.modeAResult.maxAchievableFinalFormatted}/30
                        </p>
                      </div>
                      <div className="rounded-lg border border-border bg-surface-muted/40 p-3">
                        <p className="text-xs text-ink-muted">Still needed</p>
                        <p className="mt-1 text-base font-semibold tabular-nums text-ink">
                          {computed.modeAResult.remainingMarksNeeded !== null
                            ? formatMark(computed.modeAResult.remainingMarksNeeded)
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <ScoreCompositionBar
                      label="Mid-1 composition"
                      convertedExam={computed.modeAResult.mid1.convertedExam}
                      assignment={computed.modeAResult.mid1.assignment}
                      quiz={computed.modeAResult.mid1.quiz}
                      total={computed.modeAResult.mid1.total}
                    />

                    {computed.modeAResult.requiredMid2Total !== null &&
                      computed.modeAResult.projectedFinalScore !== null &&
                      computed.modeAResult.higherMidAtRequired !== null && (
                        <WeightedResultStrip
                          mid1Total={computed.modeAResult.mid1.total}
                          mid2Total={computed.modeAResult.requiredMid2Total}
                          higherMid={computed.modeAResult.higherMidAtRequired}
                          finalScore={computed.modeAResult.projectedFinalScore}
                        />
                      )}

                    {computed.modeAResult.minimumWrittenExam &&
                      computed.modeAResult.status !== "not-achievable" && (
                        <p className="text-xs text-ink-muted tabular-nums">
                          {computed.modeAResult.minimumWrittenExam.isFixed
                            ? `Fixed Mid-2 written exam: ${formatMark(computed.modeAResult.minimumWrittenExam.raw)}/30 (${formatMark(computed.modeAResult.minimumWrittenExam.converted)}/15 converted).`
                            : `Minimum Mid-2 written exam: ${formatMark(computed.modeAResult.minimumWrittenExam.raw)}/30 (${formatMark(computed.modeAResult.minimumWrittenExam.converted)}/15 converted)${
                                computed.modeAResult.minimumWrittenExam.assumedFullAssignment ||
                                computed.modeAResult.minimumWrittenExam.assumedFullQuiz
                                  ? ", assuming full marks in unentered components"
                                  : ""
                              }.`}
                        </p>
                      )}
                  </CardContent>
                </Card>

                {/* Step-by-step calculation */}
                <Card>
                  <CardContent className="p-5 space-y-3">
                    <h3 className="text-sm font-semibold text-ink">Step-by-step calculation</h3>
                    <ol className="space-y-3">
                      {computed.modeAResult.explanation.map((step, i) => (
                        <li key={step.title} className="flex gap-3 text-sm">
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted text-xs font-medium tabular-nums text-ink-muted">
                            {i + 1}
                          </span>
                          <div className="space-y-1">
                            <p className="font-medium text-ink">{step.title}</p>
                            <p className="text-ink-muted">{step.detail}</p>
                            {step.formula && (
                              <p className="font-mono text-xs rounded-md bg-surface-muted/70 px-2.5 py-1.5 text-ink inline-block max-w-full break-words">
                                {step.formula}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ol>
                  </CardContent>
                </Card>

                {/* Curated Mid-2 component combinations */}
                {computed.modeAResult.curatedCombinations.length > 0 && (
                  <Card>
                    <CardContent className="p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-ink">
                            Sample Mid-2 component combinations
                          </h3>
                          <p className="text-xs text-ink-muted mt-0.5">
                            {computed.modeAResult.totalCombinationCount.toLocaleString()} valid
                            combination
                            {computed.modeAResult.totalCombinationCount === 1 ? "" : "s"} reach{" "}
                            {formatMark(computed.modeAResult.requiredMid2Total!)}/30.
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setCombinationsOpen(true)}
                        >
                          <ListFilter className="h-3.5 w-3.5" aria-hidden="true" />
                          View all combinations
                        </Button>
                      </div>

                      <div className="overflow-x-auto rounded-lg border border-border">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-border bg-surface-muted/70 text-xs font-medium text-ink-muted">
                            <tr>
                              <th className="px-3 py-2">Written (/30)</th>
                              <th className="px-3 py-2">Converted (/15)</th>
                              <th className="px-3 py-2">Assignment (/5)</th>
                              <th className="px-3 py-2">Quiz (/10)</th>
                              <th className="px-3 py-2 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border tabular-nums">
                            {computed.modeAResult.curatedCombinations.map((c) => (
                              <tr key={`${c.writtenExam}-${c.assignment}-${c.quiz}`}>
                                <td className="px-3 py-2.5 font-medium text-ink">
                                  {formatMark(c.writtenExam)}
                                </td>
                                <td className="px-3 py-2.5 text-ink-muted">
                                  {formatMark(c.convertedExam)}
                                </td>
                                <td className="px-3 py-2.5 text-ink">
                                  {formatMark(c.assignment)}
                                </td>
                                <td className="px-3 py-2.5 text-ink">{formatMark(c.quiz)}</td>
                                <td className="px-3 py-2.5 text-right font-semibold text-ink">
                                  {formatMark(c.total)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {computed.modeAResult.requiredMid2Total !== null && (
                  <CombinationsDialog
                    open={combinationsOpen}
                    onClose={() => setCombinationsOpen(false)}
                    targetTotal={computed.modeAResult.requiredMid2Total}
                    wholeMarksOnly={wholeMarksOnly}
                    known={computed.knownMid2Obj}
                  />
                )}
              </>
            ) : (
              <Card>
                <CardContent className="p-6 text-sm text-ink-muted">
                  Complete your Mid-1 marks and target score to see the minimum required Mid-2
                  marks and component combinations.
                </CardContent>
              </Card>
            )
          ) : computed.modeBResult ? (
            <Card>
              <CardContent className="p-5 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-ink-muted">Target final score</p>
                    <p className="text-3xl font-semibold tracking-tight tabular-nums text-ink">
                      {computed.modeBResult.formattedTarget}
                      <span className="text-base font-medium text-ink-muted">/30</span>
                    </p>
                  </div>
                  <StatusBadge status={computed.modeBResult.status} />
                </div>

                <p className="text-sm text-ink">{computed.modeBResult.statusMessage}</p>
                <p className="text-xs text-ink-muted">
                  These are <strong>calculated combinations</strong> that meet your target under
                  the 80/20 rule — not predictions or guaranteed results.
                </p>

                {computed.modeBResult.fewerThanFiveReason && (
                  <p className="rounded-lg border border-border bg-surface-muted/60 px-3.5 py-2.5 text-xs text-ink-muted">
                    {computed.modeBResult.fewerThanFiveReason}
                  </p>
                )}

                {computed.modeBResult.suggestions.length > 0 && (
                  <div className="space-y-3">
                    {computed.modeBResult.suggestions.map((pair) => {
                      const expanded = expandedPairId === pair.id;
                      const selected = selectedPairId === pair.id;
                      return (
                        <div
                          key={pair.id}
                          className={cn(
                            "rounded-lg border transition-colors",
                            selected
                              ? "border-primary bg-primary-tint/30"
                              : "border-border bg-surface",
                          )}
                        >
                          <div className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-semibold text-primary">
                                  {pair.categoryLabel}
                                </span>
                                <span className="text-xs text-ink-muted tabular-nums">
                                  Final {pair.formattedFinalScore}/30
                                  {pair.overshoot > 0
                                    ? ` (+${pair.formattedOvershoot})`
                                    : " (exact)"}
                                </span>
                              </div>
                              <p className="text-base font-semibold tabular-nums text-ink">
                                Mid-1: {formatMark(pair.mid1Total)}/30{" "}
                                <span className="text-ink-muted font-normal mx-1">·</span>{" "}
                                Mid-2: {formatMark(pair.mid2Total)}/30
                              </p>
                              <p className="text-xs text-ink-muted">{pair.tradeOff}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  setExpandedPairId(expanded ? null : pair.id)
                                }
                                aria-expanded={expanded}
                              >
                                {expanded ? "Hide" : "Breakdown"}
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => handleSelectPairForPlanner(pair)}
                              >
                                Open in planner
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            </div>
                          </div>

                          {expanded && (
                            <div className="border-t border-border bg-surface-muted/35 p-4 grid gap-3 sm:grid-cols-2 text-xs tabular-nums">
                              <div className="rounded-md border border-border bg-surface p-3 space-y-1">
                                <p className="font-semibold text-ink">
                                  Mid-1 sample ({formatMark(pair.mid1Total)}/30)
                                </p>
                                <p className="text-ink-muted">
                                  Written exam:{" "}
                                  <span className="text-ink font-medium">
                                    {formatMark(pair.mid1SampleBreakdown.writtenExam)}/30
                                  </span>{" "}
                                  ({formatMark(pair.mid1SampleBreakdown.convertedExam)}/15)
                                </p>
                                <p className="text-ink-muted">
                                  Assignment:{" "}
                                  <span className="text-ink font-medium">
                                    {formatMark(pair.mid1SampleBreakdown.assignment)}/5
                                  </span>{" "}
                                  · Quiz:{" "}
                                  <span className="text-ink font-medium">
                                    {formatMark(pair.mid1SampleBreakdown.quiz)}/10
                                  </span>
                                </p>
                                <p className="text-ink-muted">
                                  {pair.mid1CombinationCount.toLocaleString()} possible
                                  breakdowns
                                </p>
                              </div>
                              <div className="rounded-md border border-border bg-surface p-3 space-y-1">
                                <p className="font-semibold text-ink">
                                  Mid-2 sample ({formatMark(pair.mid2Total)}/30)
                                </p>
                                <p className="text-ink-muted">
                                  Written exam:{" "}
                                  <span className="text-ink font-medium">
                                    {formatMark(pair.mid2SampleBreakdown.writtenExam)}/30
                                  </span>{" "}
                                  ({formatMark(pair.mid2SampleBreakdown.convertedExam)}/15)
                                </p>
                                <p className="text-ink-muted">
                                  Assignment:{" "}
                                  <span className="text-ink font-medium">
                                    {formatMark(pair.mid2SampleBreakdown.assignment)}/5
                                  </span>{" "}
                                  · Quiz:{" "}
                                  <span className="text-ink font-medium">
                                    {formatMark(pair.mid2SampleBreakdown.quiz)}/10
                                  </span>
                                </p>
                                <p className="text-ink-muted">
                                  {pair.mid2CombinationCount.toLocaleString()} possible
                                  breakdowns
                                </p>
                              </div>
                              <div className="sm:col-span-2 text-ink-muted">
                                Weighting:{" "}
                                {pair.higherMid === "equal"
                                  ? "Equal totals in both mids."
                                  : `${pair.higherMid === "mid1" ? "Mid-1" : "Mid-2"} (${formatMark(pair.higherMidTotal)}) gets 80%, lower (${formatMark(pair.lowerMidTotal)}) gets 20%.`}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-ink-muted">
                Enter a valid target between 0 and 30 to see calculated Mid-1 / Mid-2
                combinations.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
