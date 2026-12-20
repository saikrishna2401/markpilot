"use client";

import { useMemo, useState } from "react";
import { GitCompare, History, Trash2 } from "lucide-react";
import { formatMark, formatScore } from "@/lib/engine";
import { useStore } from "@/components/shared/store-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/feedback";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/shared/status-badge";

export default function HistoryPage() {
  const { data, hydrated, deleteCalculations } = useStore();
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [modeFilter, setModeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [deleteIds, setDeleteIds] = useState<string[] | null>(null);

  const subjectMap = useMemo(
    () => new Map(data.subjects.map((s) => [s.id, s.name])),
    [data.subjects],
  );

  const filtered = useMemo(() => {
    return data.calculations.filter((c) => {
      if (subjectFilter === "none" && c.subjectId !== null) return false;
      if (subjectFilter !== "all" && subjectFilter !== "none" && c.subjectId !== subjectFilter)
        return false;
      if (modeFilter !== "all" && c.mode !== modeFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (dateFilter && !c.createdAt.startsWith(dateFilter)) return false;
      return true;
    });
  }, [data.calculations, subjectFilter, modeFilter, statusFilter, dateFilter]);

  const selectedRecords = useMemo(
    () => data.calculations.filter((c) => selectedIds.includes(c.id)),
    [data.calculations, selectedIds],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            History
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Saved calculation snapshots stored locally in this browser.
          </p>
        </div>
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={selectedIds.length < 2 || selectedIds.length > 3}
              onClick={() => setCompareOpen(true)}
            >
              <GitCompare className="h-3.5 w-3.5" aria-hidden="true" />
              Compare ({selectedIds.length})
            </Button>
            <Button
              variant="danger-outline"
              size="sm"
              onClick={() => setDeleteIds(selectedIds)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete selected
            </Button>
          </div>
        )}
      </div>

      {data.calculations.length > 0 && (
        <Card className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="min-h-[40px] rounded-lg border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">All subjects</option>
            <option value="none">General (no subject)</option>
            {data.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="min-h-[40px] rounded-lg border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">All modes</option>
            <option value="known-mid1">I know Mid-1</option>
            <option value="target-only">I know my target</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[40px] rounded-lg border border-border bg-surface px-3 text-sm text-ink"
          >
            <option value="all">All statuses</option>
            <option value="already-secured">Already secured</option>
            <option value="achievable">Achievable</option>
            <option value="high-effort">High effort</option>
            <option value="not-achievable">Not achievable</option>
            <option value="feasible">Feasible combinations</option>
          </select>

          <Input
            type="date"
            aria-label="Filter by date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="min-h-[40px]"
          />
        </Card>
      )}

      {!hydrated ? (
        <Card className="p-6 text-sm text-ink-muted">Loading history…</Card>
      ) : data.calculations.length === 0 ? (
        <EmptyState
          icon={<History className="h-8 w-8" aria-hidden="true" />}
          title="No saved calculations yet"
          description="Open the Calculator and click Save calculation whenever you want to keep a snapshot for comparison."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching calculations"
          description="Try clearing one of the filters."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSubjectFilter("all");
                setModeFilter("all");
                setStatusFilter("all");
                setDateFilter("");
              }}
            >
              Reset filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const checked = selectedIds.includes(c.id);
            return (
              <Card
                key={c.id}
                className={`p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                  checked ? "border-primary bg-primary-tint/20" : ""
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelect(c.id)}
                    aria-label={`Select ${c.label}`}
                    className="mt-1 h-4 w-4 accent-[var(--primary)] cursor-pointer"
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-ink">{c.label}</p>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="text-xs text-ink-muted tabular-nums">
                      {c.mode === "known-mid1" ? "I know Mid-1" : "I know my target"} · Target{" "}
                      {formatScore(c.targetScore)}/30
                      {c.subjectId && subjectMap.has(c.subjectId)
                        ? ` · ${subjectMap.get(c.subjectId)}`
                        : ""}
                      {" · "}Engine v{c.engineVersion}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {new Date(c.createdAt).toLocaleString()}
                      {c.resultSnapshot.mode === "known-mid1" &&
                      c.resultSnapshot.requiredMid2Total !== null
                        ? ` · Minimum Mid-2: ${formatMark(c.resultSnapshot.requiredMid2Total)}/30`
                        : c.resultSnapshot.mode === "known-mid1"
                          ? ` · Max achievable: ${c.resultSnapshot.maxAchievableFinalFormatted}/30`
                          : ` · ${c.resultSnapshot.totalFeasiblePairCount.toLocaleString()} feasible pairs`}
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDeleteIds([c.id])}
                  aria-label={`Delete ${c.label}`}
                >
                  <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
                </Button>
              </Card>
            );
          })}
        </div>
      )}

      {/* Compare 2–3 saved calculations */}
      <Dialog
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare calculations"
        description={`Side-by-side comparison of ${selectedRecords.length} saved calculations.`}
        className="max-w-3xl"
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-xs tabular-nums">
          {selectedRecords.map((c) => (
            <div key={c.id} className="rounded-lg border border-border p-3.5 space-y-2">
              <p className="font-semibold text-ink text-sm">{c.label}</p>
              <StatusBadge status={c.status} />
              <div className="space-y-1 pt-1 text-ink-muted">
                <p>Mode: {c.mode === "known-mid1" ? "Mid-1 known" : "Target only"}</p>
                <p>Target: {formatScore(c.targetScore)}/30</p>
                {c.resultSnapshot.mode === "known-mid1" ? (
                  <>
                    <p>Mid-1 total: {formatMark(c.resultSnapshot.mid1.total)}/30</p>
                    <p>
                      Req. Mid-2:{" "}
                      {c.resultSnapshot.requiredMid2Total !== null
                        ? `${formatMark(c.resultSnapshot.requiredMid2Total)}/30`
                        : "Impossible"}
                    </p>
                    <p>Max final: {c.resultSnapshot.maxAchievableFinalFormatted}/30</p>
                  </>
                ) : (
                  <p>
                    Feasible pairs: {c.resultSnapshot.totalFeasiblePairCount.toLocaleString()}
                  </p>
                )}
                <p>Engine: v{c.engineVersion}</p>
              </div>
            </div>
          ))}
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteIds !== null}
        onClose={() => setDeleteIds(null)}
        title="Delete calculation(s)?"
        description={`Remove ${deleteIds?.length ?? 0} saved calculation${deleteIds?.length === 1 ? "" : "s"} from this browser?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleteIds) return;
          deleteCalculations(deleteIds);
          setSelectedIds((prev) => prev.filter((id) => !deleteIds.includes(id)));
          setDeleteIds(null);
        }}
      />
    </div>
  );
}
