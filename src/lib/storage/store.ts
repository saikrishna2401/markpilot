import {
  DEFAULT_RULES,
  ENGINE_VERSION,
  formatScore,
  solveKnownMid1,
  solveTargetOnly,
  type KnownMid1Result,
  type KnownMidMarks,
  type MidMarks,
  type PlanningMode,
  type TargetOnlyConstraints,
  type TargetOnlyResult,
} from "@/lib/engine";
import {
  deriveSubjectSummary,
  type RawMidEntry,
  type SubjectDerivedStatus,
  type SubjectWithMarks,
} from "@/lib/analytics/summary";
import {
  buildAssignmentSchema,
  buildQuizSchema,
  buildWrittenExamSchema,
  bulkSubjectsSchema,
  subjectSchema,
  targetScoreSchema,
} from "@/lib/validation/schemas";

export const STORAGE_KEY = "markpilot-data-v1";
export const SCHEMA_VERSION = 1;

export interface MarksSnapshotRecord {
  id: string;
  subjectId: string;
  mid1Total: number | null;
  mid2Total: number | null;
  finalScore: number | null;
  isProvisional: boolean;
  status: SubjectDerivedStatus;
  engineVersion: string;
  recordedAt: string;
}

export interface SavedCalculationRecord {
  id: string;
  subjectId: string | null;
  mode: PlanningMode;
  label: string;
  targetScore: number;
  status: KnownMid1Result["status"] | TargetOnlyResult["status"];
  inputs:
    | {
        mode: "known-mid1";
        target: number;
        mid1: MidMarks;
        mid2Known: KnownMidMarks;
        wholeMarksOnly: boolean;
      }
    | {
        mode: "target-only";
        target: number;
        constraints: TargetOnlyConstraints;
        wholeMarksOnly: boolean;
      };
  resultSnapshot: KnownMid1Result | TargetOnlyResult;
  engineVersion: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  subjectId: string | null;
  eventKey: string;
  kind: "status-change" | "final-completed";
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface LocalSettings {
  studentName: string;
  targetAverage: number;
  wholeMarksOnly: boolean;
}

export interface MarkPilotData {
  schemaVersion: number;
  settings: LocalSettings;
  subjects: SubjectWithMarks[];
  snapshots: MarksSnapshotRecord[];
  calculations: SavedCalculationRecord[];
  notifications: NotificationRecord[];
  updatedAt: string;
}

export interface StoreActionResult<T = undefined> {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string>;
  data?: T;
}

export function createEmptyData(): MarkPilotData {
  return {
    schemaVersion: SCHEMA_VERSION,
    settings: {
      studentName: "Student",
      targetAverage: 24,
      wholeMarksOnly: false,
    },
    subjects: [],
    snapshots: [],
    calculations: [],
    notifications: [],
    updatedAt: new Date().toISOString(),
  };
}

function generateId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

function recalculateSavedCalculation(calc: SavedCalculationRecord): SavedCalculationRecord {
  if (calc.engineVersion === ENGINE_VERSION) return calc;
  try {
    if (calc.inputs.mode === "known-mid1") {
      const refreshed = solveKnownMid1({
        mid1: calc.inputs.mid1,
        target: calc.inputs.target,
        mid2Known: calc.inputs.mid2Known,
        wholeMarksOnly: calc.inputs.wholeMarksOnly,
      });
      return {
        ...calc,
        status: refreshed.status,
        resultSnapshot: refreshed,
        engineVersion: ENGINE_VERSION,
      };
    }
    const refreshed = solveTargetOnly({
      target: calc.inputs.target,
      wholeMarksOnly: calc.inputs.wholeMarksOnly,
      constraints: calc.inputs.constraints,
    });
    return {
      ...calc,
      status: refreshed.status,
      resultSnapshot: refreshed,
      engineVersion: ENGINE_VERSION,
    };
  } catch {
    return calc;
  }
}

export function sanitizeLoadedData(raw: unknown): MarkPilotData {
  if (!raw || typeof raw !== "object") return createEmptyData();
  const obj = raw as Partial<MarkPilotData>;
  const empty = createEmptyData();

  const settings: LocalSettings = {
    studentName:
      typeof obj.settings?.studentName === "string" && obj.settings.studentName.trim()
        ? obj.settings.studentName.trim().slice(0, 100)
        : empty.settings.studentName,
    targetAverage:
      typeof obj.settings?.targetAverage === "number" &&
      Number.isFinite(obj.settings.targetAverage) &&
      obj.settings.targetAverage >= 0 &&
      obj.settings.targetAverage <= 30
        ? obj.settings.targetAverage
        : empty.settings.targetAverage,
    wholeMarksOnly: Boolean(obj.settings?.wholeMarksOnly),
  };

  // Preserve all raw marks untouched while recalculating derived calculation snapshots
  // whenever the engine version changes (e.g., v1 -> v2 ceil written-exam rounding).
  const subjects = Array.isArray(obj.subjects) ? obj.subjects : [];
  const calculations = Array.isArray(obj.calculations)
    ? obj.calculations.map((c) => recalculateSavedCalculation(c))
    : [];

  return {
    schemaVersion: SCHEMA_VERSION,
    settings,
    subjects,
    snapshots: Array.isArray(obj.snapshots) ? obj.snapshots : [],
    calculations,
    notifications: Array.isArray(obj.notifications) ? obj.notifications : [],
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : empty.updatedAt,
  };
}

export function loadDataFromStorage(storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null): MarkPilotData {
  if (!storage) return createEmptyData();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyData();
    return sanitizeLoadedData(JSON.parse(raw));
  } catch {
    return createEmptyData();
  }
}

export function persistDataToStorage(
  data: MarkPilotData,
  storage: Storage | null = typeof window !== "undefined" ? window.localStorage : null,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify({ ...data, updatedAt: new Date().toISOString() }));
    return true;
  } catch {
    return false;
  }
}

export function addSubjectPure(
  data: MarkPilotData,
  input: { name: string; targetScore: number; notes?: string },
): { next: MarkPilotData; result: StoreActionResult<{ id: string }> } {
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "name")] = issue.message;
    }
    return { next: data, result: { ok: false, fieldErrors } };
  }

  const normalized = normalizeName(parsed.data.name);
  if (data.subjects.some((s) => normalizeName(s.name) === normalized)) {
    return {
      next: data,
      result: {
        ok: false,
        fieldErrors: { name: "A subject with that name already exists." },
        message: "A subject with that name already exists.",
      },
    };
  }

  const now = new Date().toISOString();
  const id = generateId();
  const subject: SubjectWithMarks = {
    id,
    name: parsed.data.name,
    targetScore: parsed.data.targetScore,
    notes: parsed.data.notes ?? "",
    createdAt: now,
    updatedAt: now,
    mid1: { writtenExam: null, assignment: null, quiz: null },
    mid2: { writtenExam: null, assignment: null, quiz: null },
  };

  return {
    next: { ...data, subjects: [subject, ...data.subjects], updatedAt: now },
    result: { ok: true, data: { id }, message: "Subject added." },
  };
}

export function bulkAddSubjectsPure(
  data: MarkPilotData,
  input: { lines: string; targetScore: number },
): { next: MarkPilotData; result: StoreActionResult<{ created: number; skipped: number }> } {
  const parsed = bulkSubjectsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      next: data,
      result: { ok: false, message: parsed.error.issues[0]?.message ?? "Check your entries." },
    };
  }

  const existing = new Set(data.subjects.map((s) => normalizeName(s.name)));
  const seen = new Set<string>();
  const now = new Date().toISOString();
  const added: SubjectWithMarks[] = [];
  let skipped = 0;

  for (const line of parsed.data.lines.split(/\r?\n/)) {
    const trimmed = line.trim().slice(0, 120);
    if (!trimmed) continue;
    const key = normalizeName(trimmed);
    if (seen.has(key) || existing.has(key)) {
      skipped += 1;
      continue;
    }
    seen.add(key);
    added.push({
      id: generateId(),
      name: trimmed,
      targetScore: parsed.data.targetScore,
      notes: "",
      createdAt: now,
      updatedAt: now,
      mid1: { writtenExam: null, assignment: null, quiz: null },
      mid2: { writtenExam: null, assignment: null, quiz: null },
    });
  }

  if (added.length === 0 && skipped === 0) {
    return { next: data, result: { ok: false, message: "Enter at least one subject name." } };
  }

  return {
    next: { ...data, subjects: [...added.reverse(), ...data.subjects], updatedAt: now },
    result: {
      ok: true,
      data: { created: added.length, skipped },
      message: `Added ${added.length} subject${added.length === 1 ? "" : "s"}.${skipped > 0 ? ` Skipped ${skipped} duplicate(s).` : ""}`,
    },
  };
}

export function updateSubjectPure(
  data: MarkPilotData,
  id: string,
  input: { name: string; targetScore: number; notes?: string },
): { next: MarkPilotData; result: StoreActionResult } {
  const parsed = subjectSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[String(issue.path[0] ?? "name")] = issue.message;
    }
    return { next: data, result: { ok: false, fieldErrors } };
  }

  const normalized = normalizeName(parsed.data.name);
  if (data.subjects.some((s) => s.id !== id && normalizeName(s.name) === normalized)) {
    return {
      next: data,
      result: {
        ok: false,
        fieldErrors: { name: "A subject with that name already exists." },
        message: "A subject with that name already exists.",
      },
    };
  }

  const now = new Date().toISOString();
  return {
    next: {
      ...data,
      subjects: data.subjects.map((s) =>
        s.id === id
          ? {
              ...s,
              name: parsed.data.name,
              targetScore: parsed.data.targetScore,
              notes: parsed.data.notes ?? "",
              updatedAt: now,
            }
          : s,
      ),
      updatedAt: now,
    },
    result: { ok: true, message: "Subject updated." },
  };
}

export function duplicateSubjectPure(
  data: MarkPilotData,
  id: string,
): { next: MarkPilotData; result: StoreActionResult<{ id: string }> } {
  const original = data.subjects.find((s) => s.id === id);
  if (!original) {
    return { next: data, result: { ok: false, message: "Subject not found." } };
  }

  const existing = new Set(data.subjects.map((s) => normalizeName(s.name)));
  let copyName = `${original.name} (Copy)`;
  let idx = 2;
  while (existing.has(normalizeName(copyName))) {
    copyName = `${original.name} (Copy ${idx})`;
    idx += 1;
  }

  const now = new Date().toISOString();
  const newId = generateId();
  const copy: SubjectWithMarks = {
    ...original,
    id: newId,
    name: copyName.slice(0, 120),
    createdAt: now,
    updatedAt: now,
    mid1: { ...original.mid1 },
    mid2: { ...original.mid2 },
  };

  return {
    next: { ...data, subjects: [copy, ...data.subjects], updatedAt: now },
    result: { ok: true, data: { id: newId }, message: `Created "${copy.name}".` },
  };
}

export function deleteSubjectPure(
  data: MarkPilotData,
  id: string,
): { next: MarkPilotData; result: StoreActionResult } {
  const now = new Date().toISOString();
  return {
    next: {
      ...data,
      subjects: data.subjects.filter((s) => s.id !== id),
      snapshots: data.snapshots.filter((sn) => sn.subjectId !== id),
      calculations: data.calculations.map((c) =>
        c.subjectId === id ? { ...c, subjectId: null } : c,
      ),
      notifications: data.notifications.map((n) =>
        n.subjectId === id ? { ...n, subjectId: null } : n,
      ),
      updatedAt: now,
    },
    result: { ok: true, message: "Subject deleted." },
  };
}

export function saveSubjectMarksPure(
  data: MarkPilotData,
  subjectId: string,
  mid1: RawMidEntry,
  mid2: RawMidEntry,
  wholeMarksOnly = data.settings.wholeMarksOnly,
): { next: MarkPilotData; result: StoreActionResult } {
  const subject = data.subjects.find((s) => s.id === subjectId);
  if (!subject) {
    return { next: data, result: { ok: false, message: "Subject not found." } };
  }

  const writtenSchema = buildWrittenExamSchema(wholeMarksOnly);
  const assgnSchema = buildAssignmentSchema(wholeMarksOnly);
  const quizSchema = buildQuizSchema(wholeMarksOnly);

  const fieldErrors: Record<string, string> = {};
  const check = (
    key: string,
    val: number | null,
    schema: ReturnType<typeof buildWrittenExamSchema>,
  ) => {
    if (val === null) return;
    const res = schema.safeParse(val);
    if (!res.success) {
      fieldErrors[key] = res.error.issues[0]?.message ?? "Invalid mark.";
    }
  };

  check("mid1.writtenExam", mid1.writtenExam, writtenSchema);
  check("mid1.assignment", mid1.assignment, assgnSchema);
  check("mid1.quiz", mid1.quiz, quizSchema);
  check("mid2.writtenExam", mid2.writtenExam, writtenSchema);
  check("mid2.assignment", mid2.assignment, assgnSchema);
  check("mid2.quiz", mid2.quiz, quizSchema);

  if (Object.keys(fieldErrors).length > 0) {
    return {
      next: data,
      result: { ok: false, fieldErrors, message: "Please fix the highlighted marks." },
    };
  }

  const now = new Date().toISOString();
  const updatedSubject: SubjectWithMarks = {
    ...subject,
    mid1: { ...mid1 },
    mid2: { ...mid2 },
    updatedAt: now,
  };

  const prevSnap = data.snapshots.find((sn) => sn.subjectId === subjectId) ?? null;
  const summary = deriveSubjectSummary(updatedSubject, wholeMarksOnly);

  const snapshot: MarksSnapshotRecord = {
    id: generateId(),
    subjectId,
    mid1Total: summary.mid1Total,
    mid2Total: summary.mid2Total,
    finalScore: summary.finalScore,
    isProvisional: summary.isProvisional,
    status: summary.status,
    engineVersion: ENGINE_VERSION,
    recordedAt: now,
  };

  const notifications = [...data.notifications];
  let newNotif: NotificationRecord | null = null;

  if (summary.finalScore !== null && (!prevSnap || prevSnap.finalScore === null)) {
    const eventKey = `${subjectId}:final-completed:${summary.finalScoreFormatted}`;
    if (!notifications.some((n) => n.eventKey === eventKey)) {
      newNotif = {
        id: generateId(),
        subjectId,
        eventKey,
        kind: "final-completed",
        title: `${subject.name}: final score completed`,
        body: `Weighted 80/20 final score is ${summary.finalScoreFormatted}/30 (target ${formatScore(subject.targetScore)}/30).`,
        readAt: null,
        createdAt: now,
      };
    }
  } else if (
    prevSnap &&
    prevSnap.status !== summary.status &&
    summary.status !== "incomplete"
  ) {
    const eventKey = `${subjectId}:status:${prevSnap.status}->${summary.status}:${summary.mid1Total ?? "x"}-${summary.mid2Total ?? "x"}`;
    if (!notifications.some((n) => n.eventKey === eventKey)) {
      newNotif = {
        id: generateId(),
        subjectId,
        eventKey,
        kind: "status-change",
        title: `${subject.name}: status updated`,
        body: `Status changed to ${summary.statusLabel}.`,
        readAt: null,
        createdAt: now,
      };
    }
  }

  return {
    next: {
      ...data,
      subjects: data.subjects.map((s) => (s.id === subjectId ? updatedSubject : s)),
      snapshots: [snapshot, ...data.snapshots].slice(0, 500),
      notifications: newNotif ? [newNotif, ...notifications].slice(0, 100) : notifications,
      updatedAt: now,
    },
    result: {
      ok: true,
      message:
        summary.finalScore !== null
          ? `Marks saved locally. Final score: ${summary.finalScoreFormatted}/${DEFAULT_RULES.maxWrittenExam}.`
          : "Marks saved in this browser.",
    },
  };
}

export function saveCalculationPure(
  data: MarkPilotData,
  payload:
    | {
        mode: "known-mid1";
        subjectId?: string | null;
        label?: string;
        wholeMarksOnly?: boolean;
        target: number;
        mid1: MidMarks;
        mid2Known?: KnownMidMarks;
      }
    | {
        mode: "target-only";
        subjectId?: string | null;
        label?: string;
        wholeMarksOnly?: boolean;
        target: number;
        constraints?: TargetOnlyConstraints;
      },
): { next: MarkPilotData; result: StoreActionResult<{ id: string }> } {
  const wholeMarksOnly = Boolean(payload.wholeMarksOnly);
  const now = new Date().toISOString();
  const id = generateId();

  const subjectId =
    payload.subjectId && data.subjects.some((s) => s.id === payload.subjectId)
      ? payload.subjectId
      : null;

  const resultSnapshot =
    payload.mode === "known-mid1"
      ? solveKnownMid1({
          mid1: payload.mid1,
          target: payload.target,
          mid2Known: payload.mid2Known,
          wholeMarksOnly,
        })
      : solveTargetOnly({
          target: payload.target,
          wholeMarksOnly,
          constraints: payload.constraints,
        });

  const record: SavedCalculationRecord = {
    id,
    subjectId,
    mode: payload.mode,
    label:
      payload.label?.trim() ||
      (payload.mode === "known-mid1" ? "Mid-1 plan" : "Target-only plan"),
    targetScore: payload.target,
    status: resultSnapshot.status,
    inputs:
      payload.mode === "known-mid1"
        ? {
            mode: "known-mid1",
            target: payload.target,
            mid1: payload.mid1,
            mid2Known: payload.mid2Known ?? {},
            wholeMarksOnly,
          }
        : {
            mode: "target-only",
            target: payload.target,
            constraints: payload.constraints ?? {},
            wholeMarksOnly,
          },
    resultSnapshot,
    engineVersion: ENGINE_VERSION,
    createdAt: now,
  };

  return {
    next: {
      ...data,
      calculations: [record, ...data.calculations].slice(0, 200),
      updatedAt: now,
    },
    result: { ok: true, data: { id }, message: "Calculation saved to history." },
  };
}

export function deleteCalculationsPure(
  data: MarkPilotData,
  ids: string[],
): { next: MarkPilotData; result: StoreActionResult } {
  const idSet = new Set(ids);
  return {
    next: {
      ...data,
      calculations: data.calculations.filter((c) => !idSet.has(c.id)),
      updatedAt: new Date().toISOString(),
    },
    result: {
      ok: true,
      message: `Deleted ${ids.length} calculation${ids.length === 1 ? "" : "s"}.`,
    },
  };
}

export function updateSettingsPure(
  data: MarkPilotData,
  patch: Partial<LocalSettings>,
): { next: MarkPilotData; result: StoreActionResult } {
  const studentName =
    patch.studentName !== undefined ? patch.studentName.trim() : data.settings.studentName;
  if (!studentName) {
    return {
      next: data,
      result: { ok: false, message: "Enter a display name." },
    };
  }
  const targetAverage =
    patch.targetAverage !== undefined ? patch.targetAverage : data.settings.targetAverage;
  const targetCheck = targetScoreSchema.safeParse(targetAverage);
  if (!targetCheck.success) {
    return {
      next: data,
      result: {
        ok: false,
        message: targetCheck.error.issues[0]?.message ?? "Enter a target between 0 and 30.",
      },
    };
  }

  return {
    next: {
      ...data,
      settings: {
        studentName: studentName.slice(0, 100),
        targetAverage: targetCheck.data,
        wholeMarksOnly:
          patch.wholeMarksOnly !== undefined
            ? patch.wholeMarksOnly
            : data.settings.wholeMarksOnly,
      },
      updatedAt: new Date().toISOString(),
    },
    result: { ok: true, message: "Settings saved in this browser." },
  };
}
