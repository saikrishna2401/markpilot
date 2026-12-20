import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatMark, formatScore } from "@/lib/engine";
import type { AcademicOverview } from "@/lib/analytics/summary";
import { REPORT_DISCLAIMER } from "./csv";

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

  // Header — Midnight Indigo & Electric Cyan identity
  doc.setFillColor(49, 46, 129); // #312E81 Midnight Indigo
  doc.rect(0, 0, pageWidth, 64, "F");
  doc.setFillColor(6, 182, 212); // #06B6D4 Electric Cyan accent strip
  doc.rect(0, 62, pageWidth, 2, "F");

  // Two-bar geometric MarkPilot logo
  doc.setFillColor(124, 58, 237); // #7C3AED Royal Violet
  doc.roundedRect(36, 20, 6, 24, 2, 2, "F");
  doc.setFillColor(34, 211, 238); // #22D3EE Electric Cyan
  doc.roundedRect(45, 29, 6, 15, 2, 2, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("MarkPilot", 60, 35);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(215, 222, 232);
  doc.text("Academic Performance & Target Report", 60, 49);

  doc.setFontSize(10);
  doc.setTextColor(241, 244, 248);
  doc.text(`Student: ${studentName}`, pageWidth - 36, 30, { align: "right" });
  doc.text(
    `Generated: ${generatedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`,
    pageWidth - 36,
    46,
    { align: "right" },
  );

  // Summary strip
  doc.setTextColor(32, 43, 60);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  const avgLabel =
    overview.provisionalCount > 0
      ? `${overview.currentAverageFormatted}/30 (${overview.provisionalCount} provisional)`
      : `${overview.currentAverageFormatted}/30`;

  doc.text(`Overall average: ${avgLabel}`, 36, 90);
  doc.text(`Target average: ${formatScore(overview.targetAverage)}/30`, 280, 90);
  doc.text(`Subjects: ${overview.subjectCount}`, 470, 90);
  doc.text(`Achievable: ${overview.achievableCount}`, 570, 90);
  doc.text(`Needs attention: ${overview.attentionCount}`, 680, 90);

  // Table body
  const rows = overview.subjects.map((s) => [
    s.name,
    s.mid1.writtenExam !== null
      ? `${formatMark(s.mid1.writtenExam)} (${formatMark(s.mid1ConvertedExam ?? 0)})`
      : "—",
    s.mid1.assignment !== null ? formatMark(s.mid1.assignment) : "—",
    s.mid1.quiz !== null ? formatMark(s.mid1.quiz) : "—",
    s.mid1Total !== null ? formatMark(s.mid1Total) : "—",
    s.mid2.writtenExam !== null
      ? `${formatMark(s.mid2.writtenExam)} (${formatMark(s.mid2ConvertedExam ?? 0)})`
      : "—",
    s.mid2.assignment !== null ? formatMark(s.mid2.assignment) : "—",
    s.mid2.quiz !== null ? formatMark(s.mid2.quiz) : "—",
    s.mid2Total !== null ? formatMark(s.mid2Total) : "—",
    s.finalScoreFormatted ??
      (s.isProvisional && s.mid1Total !== null ? `${formatScore(s.mid1Total)} (Prov.)` : "—"),
    formatScore(s.targetScore),
    s.requiredMid2Total !== null ? formatMark(s.requiredMid2Total) : "—",
    s.statusLabel,
  ]);

  autoTable(doc, {
    startY: 108,
    margin: { left: 36, right: 36, bottom: 48 },
    head: [
      [
        "Subject",
        "M1 Exam\n(/30→/15)",
        "M1 Asgn\n(/5)",
        "M1 Quiz\n(/10)",
        "M1 Total\n(/30)",
        "M2 Exam\n(/30→/15)",
        "M2 Asgn\n(/5)",
        "M2 Quiz\n(/10)",
        "M2 Total\n(/30)",
        "Final\n(/30)",
        "Target\n(/30)",
        "Req. M2\n(/30)",
        "Status",
      ],
    ],
    body: rows.length > 0 ? rows : [["No subjects added yet.", "", "", "", "", "", "", "", "", "", "", "", ""]],
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 5,
      textColor: [23, 33, 58], // #17213A Deep Ink
      lineColor: [224, 229, 242], // #E0E5F2 Soft Lavender
      lineWidth: 0.5,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [236, 235, 255], // #ECEBFF Primary Tint
      textColor: [49, 46, 129], // #312E81 Midnight Indigo
      fontStyle: "bold",
      fontSize: 7.5,
      halign: "center",
    },
    columnStyles: {
      0: { cellWidth: 120, halign: "left" },
      1: { cellWidth: 53, halign: "right" },
      2: { cellWidth: 40, halign: "right" },
      3: { cellWidth: 40, halign: "right" },
      4: { cellWidth: 44, halign: "right", fontStyle: "bold" },
      5: { cellWidth: 53, halign: "right" },
      6: { cellWidth: 40, halign: "right" },
      7: { cellWidth: 40, halign: "right" },
      8: { cellWidth: 44, halign: "right", fontStyle: "bold" },
      9: { cellWidth: 60, halign: "right", fontStyle: "bold" },
      10: { cellWidth: 44, halign: "right" },
      11: { cellWidth: 46, halign: "right" },
      12: { cellWidth: 74, halign: "left" },
    },
    alternateRowStyles: {
      fillColor: [244, 247, 252], // #F4F7FC Frosted Mist
    },
    didDrawPage: (data) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(82, 97, 116);
      doc.text(REPORT_DISCLAIMER, 36, pageHeight - 24);
      doc.text(`Page ${data.pageNumber}`, pageWidth - 36, pageHeight - 24, {
        align: "right",
      });
    },
  });

  return doc.output("arraybuffer");
}
