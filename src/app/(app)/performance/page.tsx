"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Table2 } from "lucide-react";
import { formatMark, formatScore } from "@/lib/engine";
import { useStore } from "@/components/shared/store-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/shared/status-badge";

export default function PerformancePage() {
  const { data, overview, hydrated, updateSettings } = useStore();
  const [targetInput, setTargetInput] = useState<string | null>(null);
  const [targetFeedback, setTargetFeedback] = useState<string | null>(null);

  const [midChartTable, setMidChartTable] = useState(false);
  const [targetChartTable, setTargetChartTable] = useState(false);
  const [progressChartTable, setProgressChartTable] = useState(false);

  const displayedTarget =
    targetInput !== null ? targetInput : formatScore(overview.targetAverage).replace(/\.00$/, "");

  const midComparisonData = useMemo(
    () =>
      overview.subjects.map((s) => ({
        name: s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name,
        fullName: s.name,
        mid1: s.mid1Total ?? undefined,
        mid2: s.mid2Total ?? undefined,
      })),
    [overview.subjects],
  );

  const scoreVsTargetData = useMemo(
    () =>
      overview.subjects.map((s) => ({
        name: s.name.length > 16 ? `${s.name.slice(0, 15)}…` : s.name,
        fullName: s.name,
        score: s.effectiveScore ?? undefined,
        target: s.targetScore,
      })),
    [overview.subjects],
  );

  const progressData = useMemo(() => {
    const chronological = [...data.snapshots].reverse();
    return chronological.map((sn, idx) => {
      const sub = data.subjects.find((s) => s.id === sn.subjectId);
      return {
        label: `#${idx + 1}`,
        date: new Date(sn.recordedAt).toLocaleDateString(),
        subject: sub?.name ?? "Deleted subject",
        score: sn.finalScore ?? sn.mid1Total ?? undefined,
      };
    });
  }, [data.snapshots, data.subjects]);

  const handleSaveTarget = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(displayedTarget);
    const res = updateSettings({ targetAverage: num });
    setTargetFeedback(res.ok ? "Target average updated." : res.message ?? "Invalid target.");
    if (res.ok) setTargetInput(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
          Performance
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Track scores across subjects on a fixed 0–30 scale. Provisional scores include Mid-1 only.
        </p>
      </div>

      {/* Summary metrics + editable target average */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs text-ink-muted">Average score</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
            {hydrated ? overview.currentAverageFormatted : "—"}
            <span className="text-sm font-normal text-ink-muted">/30</span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            {overview.provisionalCount > 0
              ? `Includes ${overview.provisionalCount} provisional`
              : `${overview.includedCount} subject(s) included`}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-ink-muted">Highest score</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
            {overview.highestScore ? formatScore(overview.highestScore.score) : "—"}
            <span className="text-sm font-normal text-ink-muted">/30</span>
          </p>
          <p className="mt-1 truncate text-xs text-ink-muted">
            {overview.highestScore
              ? `${overview.highestScore.subjectName}${overview.highestScore.isProvisional ? " (Prov.)" : ""}`
              : "No complete mids"}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs text-ink-muted">Lowest score</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
            {overview.lowestScore ? formatScore(overview.lowestScore.score) : "—"}
            <span className="text-sm font-normal text-ink-muted">/30</span>
          </p>
          <p className="mt-1 truncate text-xs text-ink-muted">
            {overview.lowestScore
              ? `${overview.lowestScore.subjectName}${overview.lowestScore.isProvisional ? " (Prov.)" : ""}`
              : "No complete mids"}
          </p>
        </Card>

        <Card className="p-4">
          <form onSubmit={handleSaveTarget} className="space-y-2">
            <Label htmlFor="perf-target-avg" className="text-xs text-ink-muted">
              Target average (/30)
            </Label>
            <div className="flex items-center gap-2">
              <Input
                id="perf-target-avg"
                inputMode="decimal"
                value={displayedTarget}
                onChange={(e) => {
                  setTargetInput(e.target.value);
                  setTargetFeedback(null);
                }}
                className="min-h-[38px] min-w-0 flex-1 tabular-nums"
              />
              <Button type="submit" size="sm" className="shrink-0">
                Save
              </Button>
            </div>
            <p className="text-[11px] text-ink-muted tabular-nums">
              {targetFeedback ??
                (overview.improvementNeeded !== null
                  ? overview.improvementNeeded === 0
                    ? "Target average met."
                    : `Need +${formatScore(overview.improvementNeeded)} avg to reach target.`
                  : "Enter marks to calculate gap.")}
            </p>
          </form>
        </Card>
      </div>

      {!hydrated ? (
        <Card className="p-6 text-sm text-ink-muted">Loading performance…</Card>
      ) : overview.subjectCount === 0 ? (
        <EmptyState
          icon={<BarChart3 className="h-8 w-8" aria-hidden="true" />}
          title="No performance data yet"
          description="Add subjects and enter Mid-1 or Mid-2 marks to unlock charts and comparisons."
        />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Mid-1 vs Mid-2 Chart */}
            <Card className="min-w-0">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>Mid-1 vs Mid-2</CardTitle>
                  <CardDescription>Raw mid totals out of 30 per subject.</CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMidChartTable((v) => !v)}
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {midChartTable ? "View chart" : "View as table"}
                </Button>
              </CardHeader>
              <CardContent>
                {midChartTable ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead className="border-b border-border text-ink-muted">
                        <tr>
                          <th className="py-2 pr-3">Subject</th>
                          <th className="py-2 pr-3 text-right">Mid-1 (/30)</th>
                          <th className="py-2 text-right">Mid-2 (/30)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {midComparisonData.map((r) => (
                          <tr key={r.fullName}>
                            <td className="py-2 pr-3 font-medium text-ink">{r.fullName}</td>
                            <td className="py-2 pr-3 text-right">
                              {r.mid1 !== undefined ? formatMark(r.mid1) : "—"}
                            </td>
                            <td className="py-2 text-right">
                              {r.mid2 !== undefined ? formatMark(r.mid2) : "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={midComparisonData} margin={{ top: 8, right: 8, left: -12, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--ink-muted)" }} />
                        <YAxis domain={[0, 30]} tick={{ fontSize: 11, fill: "var(--ink-muted)" }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--surface)",
                            borderColor: "var(--border)",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="mid1" name="Mid-1" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="mid2" name="Mid-2" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Current Score vs Target Chart */}
            <Card className="min-w-0">
              <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle>Current score vs target</CardTitle>
                  <CardDescription>Weighted final score (or provisional Mid-1) vs target.</CardDescription>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setTargetChartTable((v) => !v)}
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {targetChartTable ? "View chart" : "View as table"}
                </Button>
              </CardHeader>
              <CardContent>
                {targetChartTable ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs tabular-nums">
                      <thead className="border-b border-border text-ink-muted">
                        <tr>
                          <th className="py-2 pr-3">Subject</th>
                          <th className="py-2 pr-3 text-right">Current (/30)</th>
                          <th className="py-2 text-right">Target (/30)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {scoreVsTargetData.map((r) => (
                          <tr key={r.fullName}>
                            <td className="py-2 pr-3 font-medium text-ink">{r.fullName}</td>
                            <td className="py-2 pr-3 text-right">
                              {r.score !== undefined ? formatScore(r.score) : "—"}
                            </td>
                            <td className="py-2 text-right">{formatScore(r.target)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={scoreVsTargetData} margin={{ top: 8, right: 8, left: -12, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--ink-muted)" }} />
                        <YAxis domain={[0, 30]} tick={{ fontSize: 11, fill: "var(--ink-muted)" }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: "var(--surface)",
                            borderColor: "var(--border)",
                            borderRadius: 8,
                            fontSize: 12,
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="score" name="Current" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="target" name="Target" fill="var(--secondary)" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Progress over time */}
          <Card className="min-w-0">
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle>Progress over time</CardTitle>
                <CardDescription>Recorded from saved marks snapshots in this browser.</CardDescription>
              </div>
              {progressData.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setProgressChartTable((v) => !v)}
                >
                  <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
                  {progressChartTable ? "View chart" : "View as table"}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {progressData.length === 0 ? (
                <p className="py-6 text-sm text-ink-muted">
                  Save marks on any subject to start tracking progress over time.
                </p>
              ) : progressChartTable ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs tabular-nums">
                    <thead className="border-b border-border text-ink-muted">
                      <tr>
                        <th className="py-2 pr-3">Snapshot</th>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Subject</th>
                        <th className="py-2 text-right">Score (/30)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {progressData.map((p) => (
                        <tr key={`${p.label}-${p.subject}`}>
                          <td className="py-2 pr-3">{p.label}</td>
                          <td className="py-2 pr-3 text-ink-muted">{p.date}</td>
                          <td className="py-2 pr-3 font-medium text-ink">{p.subject}</td>
                          <td className="py-2 text-right">
                            {p.score !== undefined ? formatScore(p.score) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={progressData} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--ink-muted)" }} />
                      <YAxis domain={[0, 30]} tick={{ fontSize: 11, fill: "var(--ink-muted)" }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--border)",
                          borderRadius: 8,
                          fontSize: 12,
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        name="Score (/30)"
                        stroke="var(--accent)"
                        strokeWidth={2.5}
                        dot={{ r: 3.5, fill: "var(--primary)" }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Subject-wise summary table */}
          <Card className="overflow-hidden">
            <CardHeader>
              <CardTitle>Subject breakdown</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm tabular-nums">
                <thead className="border-y border-border bg-surface-muted/70 text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-4 py-2.5 text-right">Mid-1</th>
                    <th className="px-4 py-2.5 text-right">Mid-2</th>
                    <th className="px-4 py-2.5 text-right">Current</th>
                    <th className="px-4 py-2.5 text-right">Target</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {overview.subjects.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-medium text-ink">{s.name}</td>
                      <td className="px-4 py-2.5 text-right text-ink-muted">
                        {s.mid1Total !== null ? formatMark(s.mid1Total) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right text-ink-muted">
                        {s.mid2Total !== null ? formatMark(s.mid2Total) : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-ink">
                        {s.finalScoreFormatted ??
                          (s.isProvisional && s.mid1Total !== null
                            ? `${formatScore(s.mid1Total)} (Prov.)`
                            : "—")}
                      </td>
                      <td className="px-4 py-2.5 text-right">{formatScore(s.targetScore)}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={s.status} label={s.statusLabel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
