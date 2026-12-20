import { describe, expect, it } from "vitest";
import { buildAcademicOverview } from "@/lib/analytics/summary";
import { buildMarksPdfBuffer } from "./pdf";

describe("PDF export", () => {
  it("generates a valid PDF binary using corrected ceil written-exam totals", () => {
    const overview = buildAcademicOverview(
      [
        {
          id: "sub-odd",
          name: "Advanced Operating Systems & Distributed Computing",
          targetScore: 25,
          notes: "",
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
          mid1: { writtenExam: 23, assignment: 4, quiz: 8 }, // ceil(23/2) + 4 + 8 = 24
          mid2: { writtenExam: 29, assignment: 4, quiz: 7 }, // ceil(29/2) + 4 + 7 = 26
        },
      ],
      25,
      false,
    );

    expect(overview.subjects[0]?.mid1ConvertedExam).toBe(12);
    expect(overview.subjects[0]?.mid2ConvertedExam).toBe(15);
    expect(overview.subjects[0]?.mid1Total).toBe(24);
    expect(overview.subjects[0]?.mid2Total).toBe(26);
    expect(overview.subjects[0]?.finalScoreFormatted).toBe("25.60");

    const buf = buildMarksPdfBuffer({
      studentName: "Alice",
      generatedAt: new Date("2026-12-20T05:00:00Z"),
      overview,
    });
    const bytes = new Uint8Array(buf);
    expect(bytes.length).toBeGreaterThan(1500);
    const header = String.fromCharCode(...bytes.slice(0, 5));
    expect(header).toBe("%PDF-");
  });
});
