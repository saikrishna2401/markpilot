import { describe, expect, it } from "vitest";
import {
  addSubjectPure,
  bulkAddSubjectsPure,
  createEmptyData,
  deleteCalculationsPure,
  deleteSubjectPure,
  duplicateSubjectPure,
  loadDataFromStorage,
  persistDataToStorage,
  saveCalculationPure,
  saveSubjectMarksPure,
  updateSettingsPure,
  updateSubjectPure,
} from "./store";

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

describe("MarkPilot localStorage store", () => {
  it("persists and reloads subjects, marks, calculations, and settings", () => {
    const storage = createMemoryStorage();
    let state = createEmptyData();

    const add = addSubjectPure(state, { name: "Operating Systems", targetScore: 25 });
    expect(add.result.ok).toBe(true);
    state = add.next;
    const subjectId = add.result.data!.id;

    // Duplicate check (case-insensitive)
    const dup = addSubjectPure(state, { name: "  operating systems  ", targetScore: 24 });
    expect(dup.result.ok).toBe(false);

    // Bulk add skips duplicate
    const bulk = bulkAddSubjectsPure(state, {
      lines: "Operating Systems\nDBMS\nComputer Networks\nDBMS",
      targetScore: 24,
    });
    expect(bulk.result.data).toEqual({ created: 2, skipped: 2 });
    state = bulk.next;

    // Save Mid-1 only -> provisional snapshot
    const m1 = saveSubjectMarksPure(
      state,
      subjectId,
      { writtenExam: 22, assignment: 4, quiz: 8 },
      { writtenExam: null, assignment: null, quiz: null },
    );
    expect(m1.result.ok).toBe(true);
    state = m1.next;
    expect(state.snapshots[0]?.isProvisional).toBe(true);
    expect(state.snapshots[0]?.mid1Total).toBe(23);
    expect(state.notifications).toHaveLength(0);

    // Save Mid-2 -> completed final score 25.00 + notification
    const m2 = saveSubjectMarksPure(
      state,
      subjectId,
      { writtenExam: 22, assignment: 4, quiz: 8 },
      { writtenExam: 26, assignment: 4.5, quiz: 8 },
    );
    expect(m2.result.ok).toBe(true);
    state = m2.next;
    expect(state.snapshots[0]?.finalScore).toBe(25);
    expect(state.notifications).toHaveLength(1);
    expect(state.notifications[0]?.kind).toBe("final-completed");

    // Re-saving same final score does not duplicate notification
    const m2Again = saveSubjectMarksPure(
      state,
      subjectId,
      { writtenExam: 22, assignment: 4, quiz: 8 },
      { writtenExam: 26, assignment: 4.5, quiz: 8 },
    );
    expect(m2Again.next.notifications).toHaveLength(1);

    // Save calculation (recomputed by engine)
    const calc = saveCalculationPure(state, {
      mode: "known-mid1",
      subjectId,
      label: "Mid-1 check",
      target: 25,
      mid1: { writtenExam: 22, assignment: 4, quiz: 8 },
    });
    expect(calc.result.ok).toBe(true);
    state = calc.next;

    // Settings
    const settings = updateSettingsPure(state, {
      studentName: "Sai",
      targetAverage: 25.5,
      wholeMarksOnly: true,
    });
    expect(settings.result.ok).toBe(true);
    state = settings.next;

    // Persist & reload
    expect(persistDataToStorage(state, storage)).toBe(true);
    const reloaded = loadDataFromStorage(storage);
    expect(reloaded.settings.studentName).toBe("Sai");
    expect(reloaded.settings.targetAverage).toBe(25.5);
    expect(reloaded.settings.wholeMarksOnly).toBe(true);
    expect(reloaded.subjects).toHaveLength(3);
    expect(reloaded.calculations).toHaveLength(1);
    expect(reloaded.calculations[0]?.resultSnapshot.mode).toBe("known-mid1");

    // Update, duplicate, delete subject and calculation
    const upd = updateSubjectPure(reloaded, subjectId, {
      name: "OS Lab",
      targetScore: 26,
      notes: "Priority",
    });
    expect(upd.result.ok).toBe(true);

    const copied = duplicateSubjectPure(upd.next, subjectId);
    expect(copied.result.ok).toBe(true);
    expect(copied.next.subjects.length).toBe(4);

    const delCalc = deleteCalculationsPure(copied.next, [reloaded.calculations[0]!.id]);
    expect(delCalc.next.calculations).toHaveLength(0);

    const delSub = deleteSubjectPure(delCalc.next, subjectId);
    expect(delSub.next.subjects.some((s) => s.id === subjectId)).toBe(false);
  });

  it("handles corrupted JSON gracefully", () => {
    const storage = createMemoryStorage();
    storage.setItem("markpilot-data-v1", "{bad json");
    const loaded = loadDataFromStorage(storage);
    expect(loaded.subjects).toEqual([]);
    expect(loaded.settings.targetAverage).toBe(24);
  });

  it("recalculates legacy v1 saved calculations on load while preserving raw marks", () => {
    const storage = createMemoryStorage();
    const legacy = {
      schemaVersion: 1,
      settings: { studentName: "Sai", targetAverage: 24, wholeMarksOnly: false },
      subjects: [
        {
          id: "sub-1",
          name: "Compiler Design",
          targetScore: 25,
          notes: "",
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
          mid1: { writtenExam: 23, assignment: 4, quiz: 8 },
          mid2: { writtenExam: null, assignment: null, quiz: null },
        },
      ],
      snapshots: [],
      calculations: [
        {
          id: "calc-1",
          subjectId: "sub-1",
          mode: "known-mid1",
          label: "Legacy odd check",
          targetScore: 26,
          status: "achievable",
          inputs: {
            mode: "known-mid1",
            target: 26,
            mid1: { writtenExam: 23, assignment: 4, quiz: 8 },
            mid2Known: {},
            wholeMarksOnly: false,
          },
          resultSnapshot: {
            mode: "known-mid1",
            mid1: { writtenExam: 23, convertedExam: 11.5, assignment: 4, quiz: 8, total: 23.5 },
            requiredMid2Total: 27,
          },
          engineVersion: "1.0.0",
          createdAt: "2026-12-01T00:00:00Z",
        },
      ],
      notifications: [],
      updatedAt: "2026-12-01T00:00:00Z",
    };

    storage.setItem("markpilot-data-v1", JSON.stringify(legacy));
    const loaded = loadDataFromStorage(storage);

    // Raw marks strictly preserved
    expect(loaded.subjects[0]?.mid1).toEqual({ writtenExam: 23, assignment: 4, quiz: 8 });
    // Derived calculation snapshot refreshed to v2.0.0 with ceil(23/2) = 12
    const calc = loaded.calculations[0]!;
    expect(calc.engineVersion).toBe("2.0.0");
    expect(calc.resultSnapshot.mode).toBe("known-mid1");
    if (calc.resultSnapshot.mode === "known-mid1") {
      expect(calc.resultSnapshot.mid1.convertedExam).toBe(12);
      expect(calc.resultSnapshot.mid1.total).toBe(24);
      expect(calc.resultSnapshot.requiredMid2Total).toBe(26.5);
    }
  });
});
