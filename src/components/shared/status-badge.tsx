import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Info,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import type { AchievabilityStatus, TargetOnlyStatus } from "@/lib/engine";
import { cn } from "@/lib/utils";

export type DisplayStatus =
  | AchievabilityStatus
  | TargetOnlyStatus
  | "completed"
  | "incomplete"
  | "provisional";

const STATUS_STYLES: Record<
  DisplayStatus,
  { bg: string; text: string; border: string; icon: typeof CheckCircle2; defaultLabel: string }
> = {
  "already-secured": {
    bg: "bg-success-tint",
    text: "text-success",
    border: "border-success/30",
    icon: ShieldCheck,
    defaultLabel: "Already secured",
  },
  achievable: {
    bg: "bg-success-tint",
    text: "text-success",
    border: "border-success/30",
    icon: CheckCircle2,
    defaultLabel: "Achievable",
  },
  feasible: {
    bg: "bg-accent-tint",
    text: "text-accent-ink",
    border: "border-accent/35",
    icon: Info,
    defaultLabel: "Feasible combinations",
  },
  "high-effort": {
    bg: "bg-warning-tint",
    text: "text-warning-ink",
    border: "border-warning/35",
    icon: AlertTriangle,
    defaultLabel: "High effort",
  },
  "not-achievable": {
    bg: "bg-danger-tint",
    text: "text-danger",
    border: "border-danger/35",
    icon: XCircle,
    defaultLabel: "Not achievable",
  },
  "no-feasible-combinations": {
    bg: "bg-danger-tint",
    text: "text-danger",
    border: "border-danger/35",
    icon: XCircle,
    defaultLabel: "No feasible combinations",
  },
  completed: {
    bg: "bg-primary-tint",
    text: "text-primary",
    border: "border-primary/25",
    icon: CheckCircle2,
    defaultLabel: "Completed",
  },
  incomplete: {
    bg: "bg-surface-muted",
    text: "text-ink-muted",
    border: "border-border",
    icon: CircleDashed,
    defaultLabel: "Marks pending",
  },
  provisional: {
    bg: "bg-secondary-tint",
    text: "text-secondary",
    border: "border-secondary/30",
    icon: Info,
    defaultLabel: "Provisional",
  },
};

export function StatusBadge({
  status,
  label,
  className,
}: {
  status: DisplayStatus;
  label?: string;
  className?: string;
}) {
  const style = STATUS_STYLES[status];
  const Icon = style.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        style.bg,
        style.text,
        style.border,
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label ?? style.defaultLabel}</span>
    </span>
  );
}
