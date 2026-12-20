import { formatMark, formatScore } from "@/lib/engine";
import type { AcademicOverview } from "@/lib/analytics/summary";

export const REPORT_DISCLAIMER =
  "Calculated from marks entered by the student. Not an official record.";

/**
 * Neutralize CSV formula injection (Excel/Sheets/LibreOffice).
 * Any cell beginning with =, +, -, @, tab, or carriage return gets prefixed with a single quote.
 */
export function sanitizeCsvFormula(value: string): string {
  if (/^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
}

export function escapeCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return '""';
  const str = typeof raw === "number" ? String(raw) : raw;
  const safe = sanitizeCsvFormula(str);
  return `"${safe.replaceAll('"', '""')}"`;
}

export function buildMarksCsv(params: {
  studentName: string;
  generatedAt: Date;
  overview: AcademicOverview;
}): string {
  const { studentName, generatedAt, overview } = params;
  const lines: string[] = [];

  lines.push(
    [
      "MarkPilot Academic Report",
      studentName,
      generatedAt.toISOString(),
      REPORT_DISCLAIMER,
    ]
      .map(escapeCsvCell)
      .join(","),
  );
  lines.push("");

  const headers = [
    "Subject",
    "Mid-1 Written (/30)",
    "Mid-1 Converted (/15)",
    "Mid-1 Assignment (/5)",
    "Mid-1 Quiz (/10)",
    "Mid-1 Total (/30)",
    "Mid-2 Written (/30)",
    "Mid-2 Converted (/15)",
    "Mid-2 Assignment (/5)",
    "Mid-2 Quiz (/10)",
    "Mid-2 Total (/30)",
    "Final Score (/30)",
    "Score Type",
    "Target (/30)",
    "Required Mid-2 (/30)",
    "Status",
  ];
  lines.push(headers.map(escapeCsvCell).join(","));

  for (const s of overview.subjects) {
    lines.push(
      [
        s.name,
        s.mid1.writtenExam !== null ? formatMark(s.mid1.writtenExam) : "",
        s.mid1ConvertedExam !== null ? formatMark(s.mid1ConvertedExam) : "",
        s.mid1.assignment !== null ? formatMark(s.mid1.assignment) : "",
        s.mid1.quiz !== null ? formatMark(s.mid1.quiz) : "",
        s.mid1Total !== null ? formatMark(s.mid1Total) : "",
        s.mid2.writtenExam !== null ? formatMark(s.mid2.writtenExam) : "",
        s.mid2ConvertedExam !== null ? formatMark(s.mid2ConvertedExam) : "",
        s.mid2.assignment !== null ? formatMark(s.mid2.assignment) : "",
        s.mid2.quiz !== null ? formatMark(s.mid2.quiz) : "",
        s.mid2Total !== null ? formatMark(s.mid2Total) : "",
        s.finalScoreFormatted ?? (s.isProvisional && s.mid1Total !== null ? formatScore(s.mid1Total) : ""),
        s.isProvisional ? "Provisional (Mid-1 only)" : s.finalScore !== null ? "Final (80/20)" : "Incomplete",
        formatScore(s.targetScore),
        s.requiredMid2Total !== null ? formatMark(s.requiredMid2Total) : "",
        s.statusLabel,
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  lines.push("");
  lines.push(
    [
      "Overall Average (/30)",
      overview.currentAverageFormatted,
      "Provisional subjects included",
      overview.provisionalCount,
      "Target Average (/30)",
      formatScore(overview.targetAverage),
    ]
      .map(escapeCsvCell)
      .join(","),
  );

  // Prepend UTF-8 BOM for proper Excel rendering
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
