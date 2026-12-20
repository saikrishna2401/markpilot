"use client";

import Link from "next/link";
import { ArrowRight, Calculator, Plus } from "lucide-react";
import { formatMark, formatScore } from "@/lib/engine";
import { useStore } from "@/components/shared/store-provider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/shared/status-badge";

export default function DashboardPage() {
  const { data, overview, hydrated } = useStore();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Overview across all subjects stored in this browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/subjects/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add subject
          </Link>
          <Link
            href="/calculator/"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand-gradient px-4 text-sm font-medium text-white shadow-sm transition-all hover:opacity-95 hover:shadow-md"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            Plan marks
          </Link>
        </div>
      </div>

      {/* KPI Summary Grid */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
        <Card className="col-span-2 md:col-span-4 lg:col-span-1 overflow-hidden border-primary/20">
          <div className="bg-brand-gradient p-4 text-white h-full">
            <p className="text-xs font-medium text-white/80">Current average</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-white">
              {hydrated ? overview.currentAverageFormatted : "—"}
              <span className="text-sm font-normal text-white/75">/30</span>
            </p>
            <p className="mt-1 text-[11px] text-white/80">
              {overview.provisionalCount > 0
                ? `Includes ${overview.provisionalCount} provisional`
                : overview.includedCount > 0
                  ? `${overview.includedCount} complete`
                  : "No complete mids yet"}
            </p>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-ink-muted">Target average</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-ink">
            {formatScore(overview.targetAverage)}
            <span className="text-sm font-normal text-ink-muted">/30</span>
          </p>
          <p className="mt-1 text-[11px] text-ink-muted">
            {overview.improvementNeeded !== null
              ? overview.improvementNeeded === 0
                ? "Target met"
                : `Gap: ${formatScore(overview.improvementNeeded)}`
              : "Editable in Performance"}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-ink-muted">Subjects</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-ink">
            {hydrated ? overview.subjectCount : "—"}
          </p>
          <p className="mt-1 text-[11px] text-ink-muted">
            {overview.incompleteCount > 0
              ? `${overview.incompleteCount} excluded (pending)`
              : "All counted"}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-ink-muted">Achievable</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-success">
            {hydrated ? overview.achievableCount : "—"}
          </p>
          <p className="mt-1 text-[11px] text-ink-muted">On track or secured</p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-ink-muted">Needs attention</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-warning-ink">
            {hydrated ? overview.attentionCount : "—"}
          </p>
          <p className="mt-1 text-[11px] text-ink-muted">High effort or missed</p>
        </Card>
      </div>

      {/* Main two-column area */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        <Card className="min-w-0 lg:col-span-7">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Subject scores vs target</CardTitle>
              <CardDescription>
                Provisional scores use Mid-1 only until Mid-2 is completed.
              </CardDescription>
            </div>
            <Link
              href="/subjects/"
              className="text-xs font-medium text-primary hover:underline whitespace-nowrap"
            >
              Manage all
            </Link>
          </CardHeader>
          <CardContent>
            {!hydrated ? (
              <p className="text-sm text-ink-muted py-4">Loading…</p>
            ) : overview.subjects.length === 0 ? (
              <EmptyState
                className="border-0 py-8"
                title="No subjects tracked yet"
                description="Add your subjects to see your live weighted average and required Mid-2 scores here."
                action={
                  <Link
                    href="/subjects/"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-white dark:text-canvas"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add your first subject
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {overview.subjects.map((s) => {
                  const pct =
                    s.effectiveScore !== null
                      ? Math.min(100, Math.max(0, (s.effectiveScore / 30) * 100))
                      : 0;
                  const targetPct = Math.min(100, Math.max(0, (s.targetScore / 30) * 100));
                  return (
                    <li key={s.id} className="py-3.5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/subjects/detail/?id=${encodeURIComponent(s.id)}`}
                          className="text-sm font-medium text-ink hover:text-primary hover:underline"
                        >
                          {s.name}
                        </Link>
                        <div className="flex items-center gap-2">
                          <span className="text-xs tabular-nums text-ink-muted">
                            {s.finalScoreFormatted
                              ? `${s.finalScoreFormatted}`
                              : s.isProvisional && s.mid1Total !== null
                                ? `${formatScore(s.mid1Total)} Prov.`
                                : "—"}{" "}
                            / {formatScore(s.targetScore)}
                          </span>
                          <StatusBadge status={s.status} label={s.statusLabel} />
                        </div>
                      </div>
                      <div className="relative h-2 w-full rounded-full bg-surface-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            s.isProvisional ? "bg-secondary/75" : "bg-brand-gradient"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                        <div
                          className="absolute top-0 bottom-0 w-0.5 bg-ink"
                          style={{ left: `${targetPct}%` }}
                          title={`Target: ${formatScore(s.targetScore)}/30`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-5">
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
            <div>
              <CardTitle>Recent calculations</CardTitle>
              <CardDescription>Saved explicitly from the calculator.</CardDescription>
            </div>
            <Link
              href="/history/"
              className="text-xs font-medium text-primary hover:underline whitespace-nowrap"
            >
              View history
            </Link>
          </CardHeader>
          <CardContent>
            {data.calculations.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-sm text-ink-muted">
                  No saved calculations yet. Use the calculator and click Save calculation to
                  keep a snapshot.
                </p>
                <Link
                  href="/calculator/"
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-ink hover:bg-surface-muted"
                >
                  Open calculator
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {data.calculations.slice(0, 6).map((c) => (
                  <li key={c.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{c.label}</p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {c.mode === "known-mid1" ? "Mid-1 plan" : "Target-only"} · Target{" "}
                        {formatScore(c.targetScore)}/30
                        {c.resultSnapshot.mode === "known-mid1" &&
                        c.resultSnapshot.requiredMid2Total !== null
                          ? ` · Needs ${formatMark(c.resultSnapshot.requiredMid2Total)}`
                          : ""}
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
