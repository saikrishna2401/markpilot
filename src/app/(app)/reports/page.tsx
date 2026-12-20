"use client";

import { useState } from "react";
import { FileDown, FileSpreadsheet, FileText } from "lucide-react";
import { formatMark, formatScore } from "@/lib/engine";
import { buildMarksCsv, REPORT_DISCLAIMER } from "@/lib/reports/csv";
import { buildMarksPdfBuffer } from "@/lib/reports/pdf";
import { useStore } from "@/components/shared/store-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/feedback";
import { StatusBadge } from "@/components/shared/status-badge";

export default function ReportsPage() {
  const { data, overview, hydrated } = useStore();
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const downloadCsv = () => {
    const now = new Date();
    const csv = buildMarksCsv({
      studentName: data.settings.studentName,
      generatedAt: now,
      overview,
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `markpilot-report-${now.toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMsg("CSV report downloaded (UTF-8 with BOM & formula-injection protection).");
  };

  const downloadPdf = () => {
    const now = new Date();
    const buffer = buildMarksPdfBuffer({
      studentName: data.settings.studentName,
      generatedAt: now,
      overview,
    });
    const blob = new Blob([buffer], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `markpilot-report-${now.toISOString().slice(0, 10)}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusMsg("PDF report downloaded.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Reports
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Export PDF and CSV summaries generated directly in your browser.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={downloadCsv} disabled={!hydrated}>
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
          <Button onClick={downloadPdf} disabled={!hydrated}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            Export PDF
          </Button>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className="rounded-lg border border-success/30 bg-success-tint px-3.5 py-2.5 text-sm text-success"
        >
          {statusMsg}
        </div>
      )}

      <Card className="p-4 text-xs text-ink-muted bg-surface-muted/40">
        {REPORT_DISCLAIMER}
      </Card>

      {!hydrated ? (
        <Card className="p-6 text-sm text-ink-muted">Loading report preview…</Card>
      ) : overview.subjectCount === 0 ? (
        <EmptyState
          icon={<FileDown className="h-8 w-8" aria-hidden="true" />}
          title="No subjects to report yet"
          description="You can still export a blank report, or add subjects first to populate the PDF and CSV summaries."
        />
      ) : (
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Report preview</CardTitle>
            <CardDescription className="tabular-nums">
              Student: {data.settings.studentName} · Average: {overview.currentAverageFormatted}/30
              {overview.provisionalCount > 0
                ? ` (${overview.provisionalCount} provisional)`
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums">
                <thead className="border-y border-border bg-surface-muted/70 font-medium text-ink-muted">
                  <tr>
                    <th className="px-4 py-2.5">Subject</th>
                    <th className="px-3 py-2.5 text-right">M1 Exam (/30→/15)</th>
                    <th className="px-3 py-2.5 text-right">M1 Total</th>
                    <th className="px-3 py-2.5 text-right">M2 Exam (/30→/15)</th>
                    <th className="px-3 py-2.5 text-right">M2 Total</th>
                    <th className="px-3 py-2.5 text-right">Final</th>
                    <th className="px-3 py-2.5 text-right">Target</th>
                    <th className="px-3 py-2.5 text-right">Req. M2</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {overview.subjects.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-2.5 font-medium text-ink">{s.name}</td>
                      <td className="px-3 py-2.5 text-right text-ink-muted">
                        {s.mid1.writtenExam !== null
                          ? `${formatMark(s.mid1.writtenExam)} (${formatMark(s.mid1ConvertedExam ?? 0)})`
                          : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-ink">
                        {s.mid1Total !== null ? formatMark(s.mid1Total) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right text-ink-muted">
                        {s.mid2.writtenExam !== null
                          ? `${formatMark(s.mid2.writtenExam)} (${formatMark(s.mid2ConvertedExam ?? 0)})`
                          : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-medium text-ink">
                        {s.mid2Total !== null ? formatMark(s.mid2Total) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-ink">
                        {s.finalScoreFormatted ??
                          (s.isProvisional && s.mid1Total !== null
                            ? `${formatScore(s.mid1Total)} (Prov.)`
                            : "—")}
                      </td>
                      <td className="px-3 py-2.5 text-right">{formatScore(s.targetScore)}</td>
                      <td className="px-3 py-2.5 text-right">
                        {s.requiredMid2Total !== null ? formatMark(s.requiredMid2Total) : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={s.status} label={s.statusLabel} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
