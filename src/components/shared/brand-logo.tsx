import { cn } from "@/lib/utils";

/**
 * MarkPilot angular M + upward-pointing arrow symbol path (transparent inner M).
 * Exact uniform ribbon thickness with crisp 45° inner/outer M geometry.
 */
const MARKPILOT_SYMBOL_PATH =
  "M 12 20 L 46 54 L 71 29 L 62 21 L 90 12 L 82 40 L 75 33 L 46 64 L 19 37 L 19 85 L 26 85 L 26 54 L 46 74 L 66 54 L 66 85 L 73 85 L 73 40 L 80 47 L 80 92 L 59 92 L 59 71 L 46 84 L 33 71 L 33 92 L 12 92 Z";

export function BrandLogo({
  className,
  showWordmark = true,
  compact = false,
}: {
  className?: string;
  showWordmark?: boolean;
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2 select-none", className)}>
      <svg
        width={compact ? 24 : 28}
        height={compact ? 24 : 28}
        viewBox="9 9 84 86"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Light: #B84A32 (var(--primary)), Dark: #D45B42 (var(--primary)) */}
        <path d={MARKPILOT_SYMBOL_PATH} fill="var(--primary)" />
      </svg>
      {showWordmark && (
        <span className="text-[17px] tracking-tight text-[#2C3E4C] [.dark_&]:text-[#EBE6DC]">
          <span className="font-bold">Mark</span>
          <span className="font-normal">Pilot</span>
        </span>
      )}
    </span>
  );
}
