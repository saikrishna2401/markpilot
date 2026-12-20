import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatMark, formatScore } from "@/lib/engine";
import type { AcademicOverview } from "@/lib/analytics/summary";
import { REPORT_DISCLAIMER } from "./csv";

// Exact MarkPilot brand palette (light theme)
const PALETTE = {
  paper: [246, 242, 233] as const, // #F6F2E9 Warm Drafting Paper
  surface: [255, 253, 249] as const, // #FFFDF9 Limestone Plaster
  ink: [31, 33, 32] as const, // #1F2120 Charcoal Ink
  inkMuted: [89, 92, 90] as const, // #595C5A Muted warm ink
  mortar: [216, 210, 197] as const, // #D8D2C5 Mortar Gray
  terracotta: [184, 74, 50] as const, // #B84A32 Kiln Terracotta
  slate: [44, 62, 76] as const, // #2C3E4C Architectural Slate
  moss: [75, 107, 83] as const, // #4B6B53 Botanical Moss
  mossTint: [235, 241, 236] as const, // #EBF1EC Botanical Moss tint
  ochreTint: [249, 240, 222] as const, // #F9F0DE Raw Ochre tint
  danger: [158, 47, 43] as const, // #9E2F2B Deep brick error
  dangerTint: [248, 230, 229] as const, // #F8E6E5 Deep brick tint
};

// Exact polygon vertices matching MARKPILOT_SYMBOL_PATH in brand-logo.tsx / icon.svg
const LOGO_POINTS: ReadonlyArray<readonly [number, number]> = [
  [12, 20],
  [46, 54],
  [71, 29],
  [62, 21],
  [90, 12],
  [82, 40],
  [75, 33],
  [46, 64],
  [19, 37],
  [19, 85],
  [26, 85],
  [26, 54],
  [46, 74],
  [66, 54],
  [66, 85],
  [73, 85],
  [73, 40],
  [80, 47],
  [80, 92],
  [59, 92],
  [59, 71],
  [46, 84],
  [33, 71],
  [33, 92],
  [12, 92],
];

function drawMarkPilotSymbol(doc: jsPDF, x: number, y: number, size: number): void {
  // Original viewBox is "9 9 84 86"
  const scale = size / 86;
  const mapX = (px: number) => x + (px - 9) * scale;
  const mapY = (py: number) => y + (py - 9) * scale;

  const first = LOGO_POINTS[0]!;
  const deltas: number[][] = [];
  for (let i = 1; i < LOGO_POINTS.length; i++) {
    const prev = LOGO_POINTS[i - 1]!;
    const curr = LOGO_POINTS[i]!;
    deltas.push([(curr[0] - prev[0]) * scale, (curr[1] - prev[1]) * scale]);
  }

  doc.setFillColor(...PALETTE.terracotta);
  doc.lines(deltas, mapX(first[0]), mapY(first[1]), [1, 1], "F", true);
}

export function buildMarksPdfBuffer(params: {
  studentName: string;
  generatedAt: Date;
  overview: AcademicOverview;
}): ArrayBuffer {
  const { studentName, generatedAt, overview } = params;
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 36;
  const contentWidth = pageWidth - marginX * 2;

  // Header band — Warm Drafting Paper with Kiln Terracotta accent rule
  doc.setFillColor(...PALETTE.paper);
  doc.rect(0, 0, pageWidth, 72, "F");
  doc.setFillColor(...PALETTE.terracotta);
  doc.rect(0, 70, pageWidth, 2.5, "F");

  // Angular M + arrow vector symbol (transparent interior over paper)
  drawMarkPilotSymbol(doc, marginX, 17, 36);

  // Wordmark: bold "Mark" + regular "Pilot" in Architectural Slate (#2C3E4C)
  const wordX = marginX + 44;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...PALETTE.slate);
  doc.text("Mark", wordX, 37);
  const markWidth = doc.getTextWidth("Mark");
  doc.setFont("helvetica", "normal");
  doc.text("Pilot", wordX + markWidth, 37);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...PALETTE.inkMuted);
  doc.text("Academic Performance & Target Report", wordX, 52);

  // Right-aligned metadata
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(...PALETTE.ink);
  doc.text(`Student: ${studentName}`, pageWidth - marginX, 33, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...PALETTE.inkMuted);
  doc.text(
    `Generated: ${generatedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`,
    pageWidth - marginX,
    49,
    { align: "right" },
  );

  // Summary KPI strip (Limestone Plaster cards with Mortar Gray borders)
  const kpiY = 88;
  const kpiH = 44;
  const kpiGap = 10;
  const kpiCount = 5;
  const kpiW = (contentWidth - kpiGap * (kpiCount - 1)) / kpiCount;

  const avgValue =
    overview.provisionalCount > 0
      ? `${overview.currentAverageFormatted}/30 (${overview.provisionalCount} prov.)`
      : `${overview.currentAverageFormatted}/30`;

  const kpis: Array<{
    label: string;
    value: string;
    accent: readonly [number, number, number];
  }> = [
    { label: "Overall average", value: avgValue, accent: PALETTE.terracotta },
    {
      label: "Target average",
      value: `${formatScore(overview.targetAverage)}/30`,
      accent: PALETTE.slate,
    },
    { label: "Subjects", value: String(overview.subjectCount), accent: PALETTE.slate },
    { label: "Achievable", value: String(overview.achievableCount), accent: PALETTE.moss },
    {
      label: "Needs attention",
      value: String(overview.attentionCount),
      accent: [200, 146, 56], // #C89238 Raw Ochre
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(...PALETTE.surface);
    doc.setDrawColor(...PALETTE.mortar);
    doc.setLineWidth(0.75);
    doc.roundedRect(x, kpiY, kpiW, kpiH, 4, 4, "FD");
    doc.setFillColor(...kpi.accent);
    doc.rect(x, kpiY + 6, 3, kpiH - 12, "F");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.inkMuted);
    doc.text(kpi.label, x + 11, kpiY + 16);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...PALETTE.ink);
    doc.text(kpi.value, x + 11, kpiY + 33);
  });

  // Table body
  const statusKeys = overview.subjects.map((s) => s.status);
  const rows = overview.subjects.map((s) => [
    s.name,
    s.mid1.writtenExam !== null
      ? `${formatMark(s.mid1.writtenExam)} (${formatMark(s.mid1ConvertedExam ?? 0)})`
      : "-",
    s.mid1.assignment !== null ? formatMark(s.mid1.assignment) : "-",
    s.mid1.quiz !== null ? formatMark(s.mid1.quiz) : "-",
    s.mid1Total !== null ? formatMark(s.mid1Total) : "-",
    s.mid2.writtenExam !== null
      ? `${formatMark(s.mid2.writtenExam)} (${formatMark(s.mid2ConvertedExam ?? 0)})`
      : "-",
    s.mid2.assignment !== null ? formatMark(s.mid2.assignment) : "-",
    s.mid2.quiz !== null ? formatMark(s.mid2.quiz) : "-",
    s.mid2Total !== null ? formatMark(s.mid2Total) : "-",
    s.finalScoreFormatted ??
      (s.isProvisional && s.mid1Total !== null ? `${formatScore(s.mid1Total)} (Prov.)` : "-"),
    formatScore(s.targetScore),
    s.requiredMid2Total !== null ? formatMark(s.requiredMid2Total) : "-",
    s.statusLabel,
  ]);

  autoTable(doc, {
    startY: 148,
    tableWidth: contentWidth,
    margin: { left: marginX, right: marginX, bottom: 48 },
    head: [
      [
        "Subject",
        "M1 Exam\n(/30 -> /15)",
        "M1 Asgn\n(/5)",
        "M1 Quiz\n(/10)",
        "M1 Total\n(/30)",
        "M2 Exam\n(/30 -> /15)",
        "M2 Asgn\n(/5)",
        "M2 Quiz\n(/10)",
        "M2 Total\n(/30)",
        "Final\n(/30)",
        "Target\n(/30)",
        "Req. M2\n(/30)",
        "Status",
      ],
    ],
    body:
      rows.length > 0
        ? rows
        : [["No subjects added yet.", "", "", "", "", "", "", "", "", "", "", "", ""]],
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 4.5,
      textColor: [...PALETTE.ink],
      fillColor: [...PALETTE.surface],
      lineColor: [...PALETTE.mortar],
      lineWidth: 0.5,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [...PALETTE.slate],
      textColor: [...PALETTE.surface],
      fontStyle: "bold",
      fontSize: 7.2,
      halign: "center",
      lineColor: [...PALETTE.slate],
    },
    alternateRowStyles: {
      fillColor: [...PALETTE.paper],
    },
    columnStyles: {
      0: { cellWidth: 140, halign: "left", fontStyle: "bold" },
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right", fontStyle: "bold" },
      5: { halign: "right" },
      6: { halign: "right" },
      7: { halign: "right" },
      8: { halign: "right", fontStyle: "bold" },
      9: { halign: "right", fontStyle: "bold" },
      10: { halign: "right" },
      11: { halign: "right" },
      12: { cellWidth: 88, halign: "left" },
    },
    didParseCell: (data) => {
      if (data.section === "body" && data.column.index === 12) {
        const status = statusKeys[data.row.index];
        if (status === "already-secured" || status === "achievable") {
          data.cell.styles.fillColor = [...PALETTE.mossTint];
          data.cell.styles.textColor = [...PALETTE.moss];
          data.cell.styles.fontStyle = "bold";
        } else if (status === "high-effort" || status === "incomplete") {
          data.cell.styles.fillColor = [...PALETTE.ochreTint];
          data.cell.styles.textColor = [...PALETTE.ink]; // Charcoal Ink on ochre tint
          data.cell.styles.fontStyle = "bold";
        } else if (status === "not-achievable") {
          data.cell.styles.fillColor = [...PALETTE.dangerTint];
          data.cell.styles.textColor = [...PALETTE.danger];
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
    didDrawPage: (data) => {
      doc.setDrawColor(...PALETTE.mortar);
      doc.setLineWidth(0.5);
      doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...PALETTE.inkMuted);
      doc.text(REPORT_DISCLAIMER, marginX, pageHeight - 21);
      doc.text(`Page ${data.pageNumber}`, pageWidth - marginX, pageHeight - 21, {
        align: "right",
      });
    },
  });

  return doc.output("arraybuffer");
}
