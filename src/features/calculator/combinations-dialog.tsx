"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  DEFAULT_RULES,
  formatMark,
  paginateBreakdowns,
  SORT_DESCRIPTIONS,
  type CombinationSort,
  type KnownMidMarks,
} from "@/lib/engine";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const SORT_OPTIONS: Array<{ value: CombinationSort; label: string }> = [
  { value: "lower-written", label: "Lower written exam marks" },
  { value: "balanced", label: "Balanced component percentages" },
  { value: "lower-quiz", label: "Lower quiz marks" },
  { value: "lower-assignment", label: "Lower assignment marks" },
  { value: "higher-written", label: "Higher written exam marks" },
];

export function CombinationsDialog({
  open,
  onClose,
  targetTotal,
  wholeMarksOnly,
  known,
  title = "All Mid-2 component combinations",
}: {
  open: boolean;
  onClose: () => void;
  targetTotal: number;
  wholeMarksOnly: boolean;
  known?: KnownMidMarks;
  title?: string;
}) {
  const [sort, setSort] = useState<CombinationSort>("lower-written");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const data = useMemo(
    () =>
      paginateBreakdowns({
        targetTotal,
        rules: DEFAULT_RULES,
        wholeMarksOnly,
        known,
        sort,
        page,
        pageSize,
      }),
    [targetTotal, wholeMarksOnly, known, sort, page],
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={`Showing ${data.totalCount.toLocaleString()} feasible combination${data.totalCount === 1 ? "" : "s"} summing to ${formatMark(targetTotal)}/30.`}
      className="max-w-2xl"
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <label htmlFor="combo-sort" className="text-sm font-medium text-ink">
            Sort combinations
          </label>
          <select
            id="combo-sort"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as CombinationSort);
              setPage(1);
            }}
            className="min-h-[40px] rounded-lg border border-border bg-surface px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-focus"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <p className="text-xs text-ink-muted">{SORT_DESCRIPTIONS[sort]}</p>

        {data.items.length === 0 ? (
          <p className="rounded-lg border border-border bg-surface-muted/60 p-4 text-sm text-ink-muted">
            No component combinations satisfy the current fixed-mark constraints.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-surface-muted/70 text-xs font-medium text-ink-muted">
                <tr>
                  <th className="px-3 py-2.5">Written (/30)</th>
                  <th className="px-3 py-2.5">Converted (/15)</th>
                  <th className="px-3 py-2.5">Assignment (/5)</th>
                  <th className="px-3 py-2.5">Quiz (/10)</th>
                  <th className="px-3 py-2.5 text-right">Total (/30)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {data.items.map((item) => (
                  <tr
                    key={`${item.writtenExam}-${item.assignment}-${item.quiz}`}
                    className="hover:bg-surface-muted/40"
                  >
                    <td className="px-3 py-2.5 font-medium text-ink">
                      {formatMark(item.writtenExam)}
                    </td>
                    <td className="px-3 py-2.5 text-ink-muted">
                      {formatMark(item.convertedExam)}
                    </td>
                    <td className="px-3 py-2.5 text-ink">{formatMark(item.assignment)}</td>
                    <td className="px-3 py-2.5 text-ink">{formatMark(item.quiz)}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-ink">
                      {formatMark(item.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data.totalPages > 1 && (
          <div className="flex items-center justify-between pt-1">
            <p className="text-xs text-ink-muted tabular-nums">
              Page {data.page} of {data.totalPages}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={data.page <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                disabled={data.page >= data.totalPages}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
