import { describe, expect, it } from "vitest";
import { buildAcademicOverview } from "@/lib/analytics/summary";
import { buildMarksCsv, escapeCsvCell, sanitizeCsvFormula } from "@/lib/reports/csv";

describe("CSV export & formula-injection protection", () => {
  it("neutralizes dangerous formula prefixes", () => {
    expect(sanitizeCsvFormula("=SUM(A1:A2)")).toBe("'=SUM(A1:A2)");
    expect(sanitizeCsvFormula("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvFormula("-cmd|'/C calc'!A0")).toBe("'-cmd|'/C calc'!A0");
    expect(sanitizeCsvFormula("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(sanitizeCsvFormula("\tcmd")).toBe("'\tcmd");
    expect(sanitizeCsvFormula("Mathematics")).toBe("Mathematics");
  });

  it("quotes cells per RFC 4180 and includes UTF-8 BOM + disclaimer", () => {
    expect(escapeCsvCell('He said "hi"')).toBe('"He said ""hi"""');
    expect(escapeCsvCell(null)).toBe('""');

    const overview = buildAcademicOverview(
      [
        {
          id: "1",
          name: "=HYPERLINK(\"https://evil.example\")",
          targetScore: 25,
          notes: "",
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
          mid1: { writtenExam: 22, assignment: 4, quiz: 8 },
          mid2: { writtenExam: 26, assignment: 4.5, quiz: 8 },
        },
        {
          id: "2",
          name: "Signals & Systems",
          targetScore: 24,
          notes: "",
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
          mid1: { writtenExam: 23, assignment: 4, quiz: 7 }, // ceil(23/2) + 4 + 7 = 23
          mid2: { writtenExam: null, assignment: null, quiz: null },
        },
        {
          id: "3",
          name: "Pending Subject",
          targetScore: 24,
          notes: "",
          createdAt: "2026-01-01T00:00:00Z",
          updatedAt: "2026-01-01T00:00:00Z",
          mid1: { writtenExam: null, assignment: null, quiz: null },
          mid2: { writtenExam: null, assignment: null, quiz: null },
        },
      ],
      24,
      false,
    );

    expect(overview.subjectCount).toBe(3);
    expect(overview.includedCount).toBe(2);
    expect(overview.provisionalCount).toBe(1);
    expect(overview.incompleteCount).toBe(1);
    expect(overview.currentAverageFormatted).toBe("24.00");

    const csv = buildMarksCsv({
      studentName: "Alice",
      generatedAt: new Date("2026-12-19T12:00:00Z"),
      overview,
    });

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Calculated from marks entered by the student. Not an official record.");
    expect(csv).toContain("\"'=HYPERLINK");
    expect(csv).toContain("Provisional (Mid-1 only)");
    expect(csv).toContain("25.00");
    // Odd written exam 23 converts to 12 (rounded up)
    expect(csv).toContain('"23","12","4","7","23"');
  });
});
