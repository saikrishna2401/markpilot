"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { buildAcademicOverview, type AcademicOverview } from "@/lib/analytics/summary";
import type { KnownMidMarks, MidMarks, TargetOnlyConstraints } from "@/lib/engine";
import {
  addSubjectPure,
  bulkAddSubjectsPure,
  createEmptyData,
  deleteCalculationsPure,
  deleteSubjectPure,
  duplicateSubjectPure,
  loadDataFromStorage,
  persistDataToStorage,
  sanitizeLoadedData,
  saveCalculationPure,
  saveSubjectMarksPure,
  STORAGE_KEY,
  updateSettingsPure,
  updateSubjectPure,
  type LocalSettings,
  type MarkPilotData,
  type StoreActionResult,
} from "@/lib/storage/store";
import type { RawMidEntry } from "@/lib/analytics/summary";

interface StoreContextValue {
  data: MarkPilotData;
  overview: AcademicOverview;
  hydrated: boolean;
  storageError: string | null;
  unreadNotificationCount: number;
  addSubject: (input: { name: string; targetScore: number; notes?: string }) => StoreActionResult<{ id: string }>;
  bulkAddSubjects: (input: { lines: string; targetScore: number }) => StoreActionResult<{ created: number; skipped: number }>;
  updateSubject: (id: string, input: { name: string; targetScore: number; notes?: string }) => StoreActionResult;
  duplicateSubject: (id: string) => StoreActionResult<{ id: string }>;
  deleteSubject: (id: string) => StoreActionResult;
  saveSubjectMarks: (
    subjectId: string,
    mid1: RawMidEntry,
    mid2: RawMidEntry,
    wholeMarksOnly?: boolean,
  ) => StoreActionResult;
  saveCalculation: (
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
  ) => StoreActionResult<{ id: string }>;
  deleteCalculations: (ids: string[]) => StoreActionResult;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<LocalSettings>) => StoreActionResult;
  importBackup: (jsonText: string) => StoreActionResult;
  clearAllData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<MarkPilotData>(() => createEmptyData());
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);

  // Hydrate strictly from browser localStorage after mount to keep SSR/export deterministic
  useEffect(() => {
    const loaded = loadDataFromStorage();
    setData(loaded);
    setHydrated(true);

    // Sync across browser tabs
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setData(loadDataFromStorage());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next: MarkPilotData) => {
    setData(next);
    const ok = persistDataToStorage(next);
    setStorageError(
      ok ? null : "Browser storage is unavailable or full. Changes may not persist after refresh.",
    );
  }, []);

  const addSubject = useCallback(
    (input: { name: string; targetScore: number; notes?: string }) => {
      const { next, result } = addSubjectPure(data, input);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const bulkAddSubjects = useCallback(
    (input: { lines: string; targetScore: number }) => {
      const { next, result } = bulkAddSubjectsPure(data, input);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const updateSubject = useCallback(
    (id: string, input: { name: string; targetScore: number; notes?: string }) => {
      const { next, result } = updateSubjectPure(data, id, input);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const duplicateSubject = useCallback(
    (id: string) => {
      const { next, result } = duplicateSubjectPure(data, id);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const deleteSubject = useCallback(
    (id: string) => {
      const { next, result } = deleteSubjectPure(data, id);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const saveSubjectMarks = useCallback(
    (
      subjectId: string,
      mid1: RawMidEntry,
      mid2: RawMidEntry,
      wholeMarksOnly?: boolean,
    ) => {
      const { next, result } = saveSubjectMarksPure(data, subjectId, mid1, mid2, wholeMarksOnly);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const saveCalculation = useCallback(
    (payload: Parameters<typeof saveCalculationPure>[1]) => {
      const { next, result } = saveCalculationPure(data, payload);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const deleteCalculations = useCallback(
    (ids: string[]) => {
      const { next, result } = deleteCalculationsPure(data, ids);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      const now = new Date().toISOString();
      commit({
        ...data,
        notifications: data.notifications.map((n) =>
          n.id === id && !n.readAt ? { ...n, readAt: now } : n,
        ),
        updatedAt: now,
      });
    },
    [data, commit],
  );

  const markAllNotificationsRead = useCallback(() => {
    const now = new Date().toISOString();
    commit({
      ...data,
      notifications: data.notifications.map((n) => (n.readAt ? n : { ...n, readAt: now })),
      updatedAt: now,
    });
  }, [data, commit]);

  const updateSettings = useCallback(
    (patch: Partial<LocalSettings>) => {
      const { next, result } = updateSettingsPure(data, patch);
      if (result.ok) commit(next);
      return result;
    },
    [data, commit],
  );

  const importBackup = useCallback(
    (jsonText: string): StoreActionResult => {
      try {
        const parsed = JSON.parse(jsonText);
        if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.subjects)) {
          return { ok: false, message: "That file does not look like a valid MarkPilot backup." };
        }
        const cleaned = sanitizeLoadedData(parsed);
        commit(cleaned);
        return {
          ok: true,
          message: `Imported ${cleaned.subjects.length} subject${cleaned.subjects.length === 1 ? "" : "s"} and ${cleaned.calculations.length} saved calculation${cleaned.calculations.length === 1 ? "" : "s"}.`,
        };
      } catch {
        return { ok: false, message: "Could not read backup JSON file." };
      }
    },
    [commit],
  );

  const clearAllData = useCallback(() => {
    commit(createEmptyData());
  }, [commit]);

  const overview = useMemo(
    () =>
      buildAcademicOverview(
        data.subjects,
        data.settings.targetAverage,
        data.settings.wholeMarksOnly,
      ),
    [data.subjects, data.settings.targetAverage, data.settings.wholeMarksOnly],
  );

  const unreadNotificationCount = useMemo(
    () => data.notifications.filter((n) => n.readAt === null).length,
    [data.notifications],
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      data,
      overview,
      hydrated,
      storageError,
      unreadNotificationCount,
      addSubject,
      bulkAddSubjects,
      updateSubject,
      duplicateSubject,
      deleteSubject,
      saveSubjectMarks,
      saveCalculation,
      deleteCalculations,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      importBackup,
      clearAllData,
    }),
    [
      data,
      overview,
      hydrated,
      storageError,
      unreadNotificationCount,
      addSubject,
      bulkAddSubjects,
      updateSubject,
      duplicateSubject,
      deleteSubject,
      saveSubjectMarks,
      saveCalculation,
      deleteCalculations,
      markNotificationRead,
      markAllNotificationsRead,
      updateSettings,
      importBackup,
      clearAllData,
    ],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}
