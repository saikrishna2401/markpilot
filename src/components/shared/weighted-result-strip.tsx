import { formatMark, formatScore, type HigherMidLabel } from "@/lib/engine";
import { cn } from "@/lib/utils";

/**
 * Displays the 80/20 weighted final score strip clearly identifying
 * which mid carries 80% weight and which carries 20% (or Equal).
 */
export function WeightedResultStrip({
  mid1Total,
  mid2Total,
  higherMid,
  finalScore,
  className,
}: {
  mid1Total: number;
  mid2Total: number;
  higherMid: HigherMidLabel;
  finalScore: number;
  className?: string;
}) {
  const higherValue = higherMid === "mid1" ? mid1Total : mid2Total;
  const lowerValue = higherMid === "mid1" ? mid2Total : mid1Total;
  const higherName =
    higherMid === "equal" ? "Equal" : higherMid === "mid1" ? "Mid-1" : "Mid-2";
  const lowerName =
    higherMid === "equal" ? "Equal" : higherMid === "mid1" ? "Mid-2" : "Mid-1";

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-surface-muted/65 p-3.5 space-y-2.5",
        className,
      )}
    >
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-border">
        <div className="h-full bg-brand-gradient" style={{ width: "80%" }} />
        <div className="h-full bg-accent" style={{ width: "20%" }} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs tabular-nums">
        <div>
          <p className="text-ink-muted">
            {higherMid === "equal" ? "Equal (80%)" : `${higherName} (80%)`}
          </p>
          <p className="font-semibold text-ink">
            {formatMark(higherValue)} × 0.8 = {formatScore(higherValue * 0.8)}
          </p>
        </div>
        <div>
          <p className="text-ink-muted">
            {higherMid === "equal" ? "Equal (20%)" : `${lowerName} (20%)`}
          </p>
          <p className="font-semibold text-ink">
            {formatMark(lowerValue)} × 0.2 = {formatScore(lowerValue * 0.2)}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-ink-muted">Weighted final</p>
          <p className="font-semibold text-accent-ink">{formatScore(finalScore)}/30</p>
        </div>
      </div>
    </div>
  );
}
