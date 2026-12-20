import { formatMark } from "@/lib/engine";
import { cn } from "@/lib/utils";

/**
 * Displays the composition of a 30-mark mid total:
 * written exam contribution (/15, odd rounded up), assignment (/5), and quiz (/10).
 */
export function ScoreCompositionBar({
  convertedExam,
  assignment,
  quiz,
  total,
  label = "Mid total composition",
  className,
}: {
  convertedExam: number;
  assignment: number;
  quiz: number;
  total: number;
  label?: string;
  className?: string;
}) {
  const examPct = Math.min(100, Math.max(0, (convertedExam / 30) * 100));
  const assgnPct = Math.min(100 - examPct, Math.max(0, (assignment / 30) * 100));
  const quizPct = Math.min(100 - examPct - assgnPct, Math.max(0, (quiz / 30) * 100));

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-medium text-ink-muted">{label}</span>
        <span className="font-semibold tabular-nums text-ink">{formatMark(total)}/30</span>
      </div>
      <div
        className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-muted"
        role="img"
        aria-label={`${label}: written exam ${formatMark(convertedExam)} of 15, assignment ${formatMark(assignment)} of 5, quiz ${formatMark(quiz)} of 10, total ${formatMark(total)} of 30`}
      >
        <div
          className="h-full bg-primary transition-all duration-200"
          style={{ width: `${examPct}%` }}
        />
        <div
          className="h-full bg-accent transition-all duration-200"
          style={{ width: `${assgnPct}%` }}
        />
        <div
          className="h-full bg-secondary transition-all duration-200"
          style={{ width: `${quizPct}%` }}
        />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
          Exam {formatMark(convertedExam)}/15
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
          Assignment {formatMark(assignment)}/5
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
          Quiz {formatMark(quiz)}/10
        </span>
      </div>
    </div>
  );
}
