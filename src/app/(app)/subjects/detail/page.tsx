"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import {
  computeFinalScore,
  computeMidTotal,
  convertWrittenExam,
  DEFAULT_RULES,
  formatMark,
  formatScore,
  type MidMarks,
} from "@/lib/engine";
import { parseOptionalMarkField } from "@/lib/validation/schemas";
import { useStore } from "@/components/shared/store-provider";
import { MarksCalculator } from "@/features/calculator/marks-calculator";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScoreCompositionBar } from "@/components/shared/score-composition-bar";
import { StatusBadge } from "@/components/shared/status-badge";
import { WeightedResultStrip } from "@/components/shared/weighted-result-strip";

function numToField(v: number | null | undefined): string {
  return v === null || v === undefined ? "" : formatMark(v);
}

function SubjectDetailContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get("id") ?? "";
  const { data, overview, hydrated, saveSubjectMarks } = useStore();

  const subject = overview.subjects.find((s) => s.id === id);

  const [m1W, setM1W] = useState("");
  const [m1A, setM1A] = useState("");
  const [m1Q, setM1Q] = useState("");
  const [m2W, setM2W] = useState("");
  const [m2A, setM2A] = useState("");
  const [m2Q, setM2Q] = useState("");
  const [dirty, setDirty] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Sync form from store when subject loads
  useEffect(() => {
    if (!subject) return;
    setM1W(numToField(subject.mid1.writtenExam));
    setM1A(numToField(subject.mid1.assignment));
    setM1Q(numToField(subject.mid1.quiz));
    setM2W(numToField(subject.mid2.writtenExam));
    setM2A(numToField(subject.mid2.assignment));
    setM2Q(numToField(subject.mid2.quiz));
    setDirty(false);
  }, [subject?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const parsedMid = (wRaw: string, aRaw: string, qRaw: string) => {
    const w = parseOptionalMarkField(wRaw);
    const a = parseOptionalMarkField(aRaw);
    const q = parseOptionalMarkField(qRaw);
    const validNums = w !== "invalid" && a !== "invalid" && q !== "invalid";
    const complete = validNums && w !== null && a !== null && q !== null;
    let total: number | null = null;
    if (complete) {
      try {
        total = computeMidTotal({ writtenExam: w, assignment: a, quiz: q }, DEFAULT_RULES);
      } catch {
        total = null;
      }
    }
    return { w, a, q, validNums, complete, total };
  };

  const liveM1 = useMemo(() => parsedMid(m1W, m1A, m1Q), [m1W, m1A, m1Q]);
  const liveM2 = useMemo(() => parsedMid(m2W, m2A, m2Q), [m2W, m2A, m2Q]);

  const liveFinal = useMemo(() => {
    if (liveM1.total === null || liveM2.total === null) return null;
    try {
      return computeFinalScore(
        { writtenExam: liveM1.w as number, assignment: liveM1.a as number, quiz: liveM1.q as number } as MidMarks,
        { writtenExam: liveM2.w as number, assignment: liveM2.a as number, quiz: liveM2.q as number } as MidMarks,
      );
    } catch {
      return null;
    }
  }, [liveM1, liveM2]);

  const subjectCalcs = useMemo(
    () => data.calculations.filter((c) => c.subjectId === id),
    [data.calculations, id],
  );
  const subjectSnaps = useMemo(
    () => data.snapshots.filter((s) => s.subjectId === id),
    [data.snapshots, id],
  );

  if (!hydrated) {
    return <Card className="p-6 text-sm text-ink-muted">Loading subject…</Card>;
  }

  if (!subject) {
    return (
      <EmptyState
        title="Subject not found"
        description="This subject doesn’t exist in this browser’s saved data."
        action={
          <Link
            href="/subjects/"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-primary px-4 text-sm font-medium text-white dark:text-canvas"
          >
            Back to subjects
          </Link>
        }
      />
    );
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setFieldErrors({});

    const nextErrs: Record<string, string> = {};
    const fields: Array<[string, number | null | "invalid"]> = [
      ["mid1.writtenExam", liveM1.w],
      ["mid1.assignment", liveM1.a],
      ["mid1.quiz", liveM1.q],
      ["mid2.writtenExam", liveM2.w],
      ["mid2.assignment", liveM2.a],
      ["mid2.quiz", liveM2.q],
    ];
    for (const [k, v] of fields) {
      if (v === "invalid") nextErrs[k] = "Enter a valid number.";
    }
    if (Object.keys(nextErrs).length > 0) {
      setFieldErrors(nextErrs);
      setMessage({ type: "err", text: "Please fix the highlighted marks." });
      return;
    }

    const res = saveSubjectMarks(
      subject.id,
      {
        writtenExam: liveM1.w as number | null,
        assignment: liveM1.a as number | null,
        quiz: liveM1.q as number | null,
      },
      {
        writtenExam: liveM2.w as number | null,
        assignment: liveM2.a as number | null,
        quiz: liveM2.q as number | null,
      },
    );

    if (!res.ok) {
      setFieldErrors(res.fieldErrors ?? {});
      setMessage({ type: "err", text: res.message ?? "Couldn’t save marks." });
      return;
    }

    setDirty(false);
    setMessage({ type: "ok", text: res.message ?? "Marks saved." });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link
          href="/subjects/"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to subjects
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
              {subject.name}
            </h1>
            <p className="mt-1 text-sm text-ink-muted tabular-nums">
              Target score: {formatScore(subject.targetScore)}/30
              {dirty && <span className="ml-2 text-warning font-medium">· Unsaved changes</span>}
            </p>
          </div>
          <StatusBadge status={subject.status} label={subject.statusLabel} />
        </div>
      </div>

      {message && (
        <div
          role="status"
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            message.type === "ok"
              ? "border-success/30 bg-success-tint text-success"
              : "border-danger/30 bg-danger-tint text-danger"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Marks entry cards */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="grid gap-5 md:grid-cols-2">
          {/* Mid-1 Card */}
          <Card className="min-w-0">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Mid-1</CardTitle>
                <span className="text-sm font-semibold tabular-nums text-ink">
                  {liveM1.total !== null ? `${formatMark(liveM1.total)}/30` : "Incomplete"}
                </span>
              </div>
              <CardDescription>Blank means not entered (not zero). Odd written marks round up.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <Label htmlFor="detail-m1-w">Written exam (/30)</Label>
                  <span className="text-xs font-semibold text-accent-ink tabular-nums">
                    {typeof liveM1.w === "number" && liveM1.w >= 0 && liveM1.w <= 30
                      ? `= ${formatMark(convertWrittenExam(liveM1.w, DEFAULT_RULES))}/15`
                      : "→ /15"}
                  </span>
                </div>
                <Input
                  id="detail-m1-w"
                  inputMode="decimal"
                  value={m1W}
                  onChange={(e) => {
                    setM1W(e.target.value);
                    setDirty(true);
                  }}
                  aria-invalid={Boolean(fieldErrors["mid1.writtenExam"])}
                  className="tabular-nums"
                  placeholder="Not entered"
                />
                {fieldErrors["mid1.writtenExam"] && (
                  <p className="text-xs text-danger">{fieldErrors["mid1.writtenExam"]}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="detail-m1-a">Assignment (/5)</Label>
                  <Input
                    id="detail-m1-a"
                    inputMode="decimal"
                    value={m1A}
                    onChange={(e) => {
                      setM1A(e.target.value);
                      setDirty(true);
                    }}
                    aria-invalid={Boolean(fieldErrors["mid1.assignment"])}
                    className="tabular-nums"
                    placeholder="Not entered"
                  />
                  {fieldErrors["mid1.assignment"] && (
                    <p className="text-xs text-danger">{fieldErrors["mid1.assignment"]}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="detail-m1-q">Quiz (/10)</Label>
                  <Input
                    id="detail-m1-q"
                    inputMode="decimal"
                    value={m1Q}
                    onChange={(e) => {
                      setM1Q(e.target.value);
                      setDirty(true);
                    }}
                    aria-invalid={Boolean(fieldErrors["mid1.quiz"])}
                    className="tabular-nums"
                    placeholder="Not entered"
                  />
                  {fieldErrors["mid1.quiz"] && (
                    <p className="text-xs text-danger">{fieldErrors["mid1.quiz"]}</p>
                  )}
                </div>
              </div>
              {liveM1.total !== null && (
                <ScoreCompositionBar
                  label="Mid-1 total"
                  convertedExam={convertWrittenExam(liveM1.w as number, DEFAULT_RULES)}
                  assignment={liveM1.a as number}
                  quiz={liveM1.q as number}
                  total={liveM1.total}
                />
              )}
            </CardContent>
          </Card>

          {/* Mid-2 Card */}
          <Card className="min-w-0">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Mid-2</CardTitle>
                <span className="text-sm font-semibold tabular-nums text-ink">
                  {liveM2.total !== null ? `${formatMark(liveM2.total)}/30` : "Incomplete"}
                </span>
              </div>
              <CardDescription>Leave blank until Mid-2 marks are released.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <Label htmlFor="detail-m2-w">Written exam (/30)</Label>
                  <span className="text-xs font-semibold text-accent-ink tabular-nums">
                    {typeof liveM2.w === "number" && liveM2.w >= 0 && liveM2.w <= 30
                      ? `= ${formatMark(convertWrittenExam(liveM2.w, DEFAULT_RULES))}/15`
                      : "→ /15"}
                  </span>
                </div>
                <Input
                  id="detail-m2-w"
                  inputMode="decimal"
                  value={m2W}
                  onChange={(e) => {
                    setM2W(e.target.value);
                    setDirty(true);
                  }}
                  aria-invalid={Boolean(fieldErrors["mid2.writtenExam"])}
                  className="tabular-nums"
                  placeholder="Not entered"
                />
                {fieldErrors["mid2.writtenExam"] && (
                  <p className="text-xs text-danger">{fieldErrors["mid2.writtenExam"]}</p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="detail-m2-a">Assignment (/5)</Label>
                  <Input
                    id="detail-m2-a"
                    inputMode="decimal"
                    value={m2A}
                    onChange={(e) => {
                      setM2A(e.target.value);
                      setDirty(true);
                    }}
                    aria-invalid={Boolean(fieldErrors["mid2.assignment"])}
                    className="tabular-nums"
                    placeholder="Not entered"
                  />
                  {fieldErrors["mid2.assignment"] && (
                    <p className="text-xs text-danger">{fieldErrors["mid2.assignment"]}</p>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="detail-m2-q">Quiz (/10)</Label>
                  <Input
                    id="detail-m2-q"
                    inputMode="decimal"
                    value={m2Q}
                    onChange={(e) => {
                      setM2Q(e.target.value);
                      setDirty(true);
                    }}
                    aria-invalid={Boolean(fieldErrors["mid2.quiz"])}
                    className="tabular-nums"
                    placeholder="Not entered"
                  />
                  {fieldErrors["mid2.quiz"] && (
                    <p className="text-xs text-danger">{fieldErrors["mid2.quiz"]}</p>
                  )}
                </div>
              </div>
              {liveM2.total !== null && (
                <ScoreCompositionBar
                  label="Mid-2 total"
                  convertedExam={convertWrittenExam(liveM2.w as number, DEFAULT_RULES)}
                  assignment={liveM2.a as number}
                  quiz={liveM2.q as number}
                  total={liveM2.total}
                />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Live Final / Provisional Strip + Save button */}
        <Card className="p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            {liveFinal ? (
              <WeightedResultStrip
                mid1Total={liveFinal.mid1Total}
                mid2Total={liveFinal.mid2Total}
                higherMid={liveFinal.higherMid}
                finalScore={liveFinal.exactScore}
              />
            ) : liveM1.total !== null ? (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge status="provisional" label="Provisional (Mid-1 only)" />
                <span className="font-semibold tabular-nums text-ink">
                  {formatScore(liveM1.total)}/30
                </span>
                <span className="text-xs text-ink-muted">
                  Complete Mid-2 to calculate the final 80/20 weighted score.
                </span>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                Enter Mid-1 marks to see your provisional score and target plan.
              </p>
            )}
          </div>
          <Button type="submit" disabled={!dirty}>
            <Save className="h-4 w-4" aria-hidden="true" />
            Save marks
          </Button>
        </Card>
      </form>

      {/* Embedded target planner using saved marks */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight text-ink">Target planner</h2>
        <MarksCalculator
          key={`${subject.id}-${subject.mid1Total ?? "x"}-${subject.mid2Total ?? "x"}-${subject.targetScore}`}
          canSave
          subjects={data.subjects}
          initialSubjectId={subject.id}
          initialTarget={formatScore(subject.targetScore).replace(/\.00$/, "")}
          initialMid1={{
            writtenExam: numToField(subject.mid1.writtenExam),
            assignment: numToField(subject.mid1.assignment),
            quiz: numToField(subject.mid1.quiz),
          }}
          initialMid2Known={{
            writtenExam: numToField(subject.mid2.writtenExam),
            assignment: numToField(subject.mid2.assignment),
            quiz: numToField(subject.mid2.quiz),
          }}
          initialWholeMarksOnly={data.settings.wholeMarksOnly}
        />
      </section>

      {/* Subject history */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Marks history</CardTitle>
            <CardDescription>Saved snapshots from this browser.</CardDescription>
          </CardHeader>
          <CardContent>
            {subjectSnaps.length === 0 ? (
              <p className="text-sm text-ink-muted">No marks saved yet for this subject.</p>
            ) : (
              <ul className="divide-y divide-border text-xs tabular-nums">
                {subjectSnaps.slice(0, 8).map((sn) => (
                  <li key={sn.id} className="flex items-center justify-between py-2.5 gap-2">
                    <span className="text-ink-muted">
                      {new Date(sn.recordedAt).toLocaleString()}
                    </span>
                    <span className="font-medium text-ink">
                      M1: {sn.mid1Total !== null ? formatMark(sn.mid1Total) : "—"} · M2:{" "}
                      {sn.mid2Total !== null ? formatMark(sn.mid2Total) : "—"}
                      {sn.finalScore !== null ? ` → ${formatScore(sn.finalScore)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Saved calculations</CardTitle>
            <CardDescription>Calculations linked to {subject.name}.</CardDescription>
          </CardHeader>
          <CardContent>
            {subjectCalcs.length === 0 ? (
              <p className="text-sm text-ink-muted">No saved calculations for this subject.</p>
            ) : (
              <ul className="divide-y divide-border text-xs tabular-nums">
                {subjectCalcs.slice(0, 8).map((c) => (
                  <li key={c.id} className="flex items-center justify-between py-2.5 gap-2">
                    <div>
                      <p className="font-medium text-ink">{c.label}</p>
                      <p className="text-ink-muted">
                        Target {formatScore(c.targetScore)}/30 ·{" "}
                        {new Date(c.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <StatusBadge status={c.status} />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function SubjectDetailPage() {
  return (
    <Suspense fallback={<Card className="p-6 text-sm text-ink-muted">Loading subject…</Card>}>
      <SubjectDetailContent />
    </Suspense>
  );
}
