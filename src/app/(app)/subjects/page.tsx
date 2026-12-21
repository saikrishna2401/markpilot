"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  BookOpen,
  Copy,
  ListPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { formatMark, formatScore } from "@/lib/engine";
import { useStore } from "@/components/shared/store-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/shared/status-badge";

type SortKey = "name" | "score-desc" | "target-desc" | "status";

export default function SubjectsPage() {
  const {
    overview,
    hydrated,
    addSubject,
    bulkAddSubjects,
    updateSubject,
    duplicateSubject,
    deleteSubject,
  } = useStore();

  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortKey>("name");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Add/Edit dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("24");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Bulk add dialog
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkLines, setBulkLines] = useState("");
  const [bulkTarget, setBulkTarget] = useState("24");
  const [bulkError, setBulkError] = useState<string | null>(null);

  // Delete confirmation
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = overview.subjects.filter((s) =>
      q ? s.name.toLowerCase().includes(q) : true,
    );
    return [...list].sort((a, b) => {
      switch (sortBy) {
        case "name":
          return a.name.localeCompare(b.name);
        case "score-desc":
          return (b.effectiveScore ?? -1) - (a.effectiveScore ?? -1);
        case "target-desc":
          return b.targetScore - a.targetScore;
        case "status":
          return a.statusLabel.localeCompare(b.statusLabel);
      }
    });
  }, [overview.subjects, search, sortBy]);

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setTarget("24");
    setNotes("");
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (s: (typeof overview.subjects)[number]) => {
    setEditingId(s.id);
    setName(s.name);
    setTarget(formatScore(s.targetScore).replace(/\.00$/, ""));
    setNotes(s.notes);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveSubject = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = Number(target);
    if (!Number.isFinite(parsedTarget)) {
      setFormError("Enter a target between 0 and 30.");
      return;
    }
    const res = editingId
      ? updateSubject(editingId, { name, targetScore: parsedTarget, notes })
      : addSubject({ name, targetScore: parsedTarget, notes });

    if (!res.ok) {
      setFormError(
        res.fieldErrors?.name ||
          res.fieldErrors?.targetScore ||
          res.message ||
          "Check your entries.",
      );
      return;
    }
    setFormOpen(false);
    setFeedback({ type: "ok", text: res.message ?? "Saved." });
  };

  const handleBulkSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedTarget = Number(bulkTarget);
    if (!Number.isFinite(parsedTarget)) {
      setBulkError("Enter a target between 0 and 30.");
      return;
    }
    const res = bulkAddSubjects({ lines: bulkLines, targetScore: parsedTarget });
    if (!res.ok) {
      setBulkError(res.message ?? "Check your entries.");
      return;
    }
    setBulkOpen(false);
    setBulkLines("");
    setBulkError(null);
    setFeedback({ type: "ok", text: res.message ?? "Subjects added." });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Subjects
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Add unlimited subjects, enter Mid-1 and Mid-2 marks, and track each target locally.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setBulkError(null);
              setBulkOpen(true);
            }}
          >
            <ListPlus className="h-4 w-4" aria-hidden="true" />
            Bulk add
          </Button>
          <Button onClick={openAdd}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add subject
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            feedback.type === "ok"
              ? "border-success/30 bg-success-tint text-success"
              : "border-danger/30 bg-danger-tint text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {hydrated && overview.subjectCount > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search subjects…"
              aria-label="Search subjects"
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <ArrowUpDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            <label htmlFor="subject-sort" className="sr-only">
              Sort subjects
            </label>
            <select
              id="subject-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="min-h-[44px] rounded-lg border border-border bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-focus"
            >
              <option value="name">Sort by name (A–Z)</option>
              <option value="score-desc">Highest score first</option>
              <option value="target-desc">Highest target first</option>
              <option value="status">Sort by status</option>
            </select>
          </div>
        </div>
      )}

      {!hydrated ? (
        <Card className="p-6 text-sm text-ink-muted">Loading subjects…</Card>
      ) : overview.subjectCount === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
          title="No subjects yet"
          description="Add your first subject to record Mid-1 and Mid-2 marks and plan exact targets in this browser."
          action={
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add your first subject
            </Button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching subjects"
          description={`No subjects match "${search}".`}
          action={
            <Button variant="secondary" onClick={() => setSearch("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <>
          {/* Desktop full table (1280px+ so all 7 columns fit comfortably without clipping) */}
          <Card className="hidden xl:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-surface-muted/70 text-xs font-medium text-ink-muted">
                  <tr>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3 text-right">Mid-1 (/30)</th>
                    <th className="px-4 py-3 text-right">Mid-2 (/30)</th>
                    <th className="px-4 py-3 text-right">Score (/30)</th>
                    <th className="px-4 py-3 text-right">Target (/30)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border tabular-nums">
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-surface-muted/35">
                      <td className="px-4 py-3 font-medium text-ink">
                        <Link
                          href={`/subjects/detail/?id=${encodeURIComponent(s.id)}`}
                          className="hover:text-primary hover:underline"
                        >
                          {s.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right text-ink-muted">
                        {s.mid1Total !== null ? formatMark(s.mid1Total) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right text-ink-muted">
                        {s.mid2Total !== null ? formatMark(s.mid2Total) : "—"}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink">
                        {s.finalScoreFormatted ??
                          (s.isProvisional && s.mid1Total !== null
                            ? `${formatScore(s.mid1Total)} (Prov.)`
                            : "—")}
                      </td>
                      <td className="px-4 py-3 text-right text-ink">
                        {formatScore(s.targetScore)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={s.status} label={s.statusLabel} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/subjects/detail/?id=${encodeURIComponent(s.id)}`}
                            className="inline-flex min-h-[36px] items-center rounded-md px-2.5 text-xs font-medium text-primary hover:bg-primary-tint"
                          >
                            Marks
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label={`Edit ${s.name}`}
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = duplicateSubject(s.id);
                              setFeedback({
                                type: res.ok ? "ok" : "err",
                                text: res.message ?? "Duplicated.",
                              });
                            }}
                            aria-label={`Duplicate ${s.name}`}
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting({ id: s.id, name: s.name })}
                            aria-label={`Delete ${s.name}`}
                            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-md text-ink-muted hover:bg-danger-tint hover:text-danger cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile & tablet/compact-laptop card grid (1 col mobile, 2 cols tablet & 1024px) */}
          <div className="grid gap-3 md:grid-cols-2 xl:hidden">
            {filtered.map((s) => (
              <Card key={s.id} className="flex flex-col p-4 gap-3">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/subjects/detail/?id=${encodeURIComponent(s.id)}`}
                    className="text-base font-semibold text-ink hover:text-primary"
                  >
                    {s.name}
                  </Link>
                  <StatusBadge status={s.status} label={s.statusLabel} />
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                  <div>
                    <p className="text-ink-muted">Mid-1</p>
                    <p className="font-semibold text-ink">
                      {s.mid1Total !== null ? `${formatMark(s.mid1Total)}/30` : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Mid-2</p>
                    <p className="font-semibold text-ink">
                      {s.mid2Total !== null ? `${formatMark(s.mid2Total)}/30` : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Target</p>
                    <p className="font-semibold text-ink">{formatScore(s.targetScore)}/30</p>
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
                  <Link
                    href={`/subjects/detail/?id=${encodeURIComponent(s.id)}`}
                    className="inline-flex min-h-[40px] items-center rounded-lg bg-primary-tint px-3 text-xs font-medium text-primary"
                  >
                    Open marks &amp; plan
                  </Link>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(s)}
                      aria-label={`Edit ${s.name}`}
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setDeleting({ id: s.id, name: s.name })}
                      aria-label={`Delete ${s.name}`}
                    >
                      <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      {/* Add / Edit Dialog */}
      <Dialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? "Edit subject" : "Add subject"}
        description="Subject names must be unique (case-insensitive)."
      >
        <form onSubmit={handleSaveSubject} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sub-name">Subject name</Label>
            <Input
              id="sub-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Operating Systems"
              maxLength={120}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-target">Target final score (out of 30)</Label>
            <Input
              id="sub-target"
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="tabular-nums"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sub-notes">Notes (optional)</Label>
            <Textarea
              id="sub-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Exam dates, lab reminders, or study goals"
              maxLength={1000}
            />
          </div>
          {formError && <p className="text-sm text-danger">{formError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingId ? "Save changes" : "Add subject"}</Button>
          </div>
        </form>
      </Dialog>

      {/* Bulk Add Dialog */}
      <Dialog
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        title="Bulk add subjects"
        description="Enter one subject name per line. Duplicate names are skipped automatically."
      >
        <form onSubmit={handleBulkSave} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="bulk-lines">Subjects (one per line)</Label>
            <Textarea
              id="bulk-lines"
              value={bulkLines}
              onChange={(e) => setBulkLines(e.target.value)}
              placeholder={"Operating Systems\nDatabase Management\nComputer Networks"}
              rows={6}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="bulk-target">Default target score (out of 30)</Label>
            <Input
              id="bulk-target"
              inputMode="decimal"
              value={bulkTarget}
              onChange={(e) => setBulkTarget(e.target.value)}
              className="tabular-nums"
              required
            />
          </div>
          {bulkError && <p className="text-sm text-danger">{bulkError}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add subjects</Button>
          </div>
        </form>
      </Dialog>

      {/* Delete confirmation */}
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete subject?"
        description={`This permanently removes "${deleting?.name}" and its saved marks snapshots from this browser.`}
        confirmLabel="Delete subject"
        onConfirm={() => {
          if (!deleting) return;
          const res = deleteSubject(deleting.id);
          setDeleting(null);
          setFeedback({ type: res.ok ? "ok" : "err", text: res.message ?? "Deleted." });
        }}
      />
    </div>
  );
}
