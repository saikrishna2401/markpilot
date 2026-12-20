import { type RuleConfig } from "./rules";

/** Component marks & mid totals are stored as exact integers scaled by 100 (hundredths). */
export const MARK_SCALE = 100;

/** Final scores & targets are stored as exact integers scaled by 10,000 (ten-thousandths). */
export const FINAL_SCALE = 10_000;

export const WEIGHT_SCALE = 100;

export function toMarkScaled(value: number): number {
  return Math.round(value * MARK_SCALE);
}

/**
 * Convert a raw written exam mark scaled by MARK_SCALE into its converted
 * contribution scaled by MARK_SCALE, rounding odd values UP to the next whole number.
 * e.g., 2300 (23) -> 1200 (12), 2200 (22) -> 1100 (11), 2900 (29) -> 1500 (15).
 */
export function convertWrittenExamScaled(rawScaled: number, rules: RuleConfig): number {
  const divisorScaled = rules.examDivisor * MARK_SCALE;
  return Math.ceil(rawScaled / divisorScaled) * MARK_SCALE;
}

export function fromMarkScaled(scaled: number): number {
  return scaled / MARK_SCALE;
}

export function toFinalScaled(value: number): number {
  return Math.round(value * FINAL_SCALE);
}

export function fromFinalScaled(scaled: number): number {
  return scaled / FINAL_SCALE;
}

/** Format a component mark or mid total without unnecessary trailing zeros (e.g., 25, 25.5). */
export function formatMark(value: number): string {
  const scaled = Math.round(value * MARK_SCALE);
  if (scaled % MARK_SCALE === 0) {
    return String(scaled / MARK_SCALE);
  }
  const fixed = (scaled / MARK_SCALE).toFixed(2);
  return fixed.replace(/\.?0+$/, "");
}

/** Format a final score or target to exactly 2 decimal places (e.g., 25.00). */
export function formatScore(value: number): string {
  return (Math.round(value * MARK_SCALE) / MARK_SCALE).toFixed(2);
}

/** Format an exact FINAL_SCALE integer to 2 decimal places (floor/round only for display). */
export function formatFinalScaled(scaled: number): string {
  const roundedHundredths = Math.round(scaled / (FINAL_SCALE / MARK_SCALE));
  return (roundedHundredths / MARK_SCALE).toFixed(2);
}

/**
 * Exact integer weighted final score in FINAL_SCALE (10,000ths).
 * Since MARK_SCALE = 100 and WEIGHT_SCALE = 100, their product is exactly FINAL_SCALE = 10,000.
 */
export function computeFinalScaledFromTotals(
  mid1Scaled: number,
  mid2Scaled: number,
  rules: RuleConfig,
): {
  higherMid: "mid1" | "mid2" | "equal";
  higherScaled: number;
  lowerScaled: number;
  higherContributionScaled: number;
  lowerContributionScaled: number;
  finalScaled: number;
} {
  const bestW = Math.round(rules.bestWeight * WEIGHT_SCALE);
  const worstW = Math.round(rules.worstWeight * WEIGHT_SCALE);

  let higherMid: "mid1" | "mid2" | "equal" = "equal";
  let higherScaled = mid1Scaled;
  let lowerScaled = mid2Scaled;

  if (mid1Scaled > mid2Scaled) {
    higherMid = "mid1";
    higherScaled = mid1Scaled;
    lowerScaled = mid2Scaled;
  } else if (mid2Scaled > mid1Scaled) {
    higherMid = "mid2";
    higherScaled = mid2Scaled;
    lowerScaled = mid1Scaled;
  }

  const higherContributionScaled = higherScaled * bestW;
  const lowerContributionScaled = lowerScaled * worstW;
  const finalScaled = higherContributionScaled + lowerContributionScaled;

  return {
    higherMid,
    higherScaled,
    lowerScaled,
    higherContributionScaled,
    lowerContributionScaled,
    finalScaled,
  };
}

/**
 * Strictly parse a user-supplied string or number into a decimal number.
 * Rejects letters, hexadecimal literals, exponent notation, NaN, Infinity, and empty strings.
 */
export function parseStrictDecimal(raw: string | number): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  // Allow optional leading minus so validation can give a clear "must be between 0 and max" message.
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Returns true when `value` is an exact multiple of `step` (checked using MARK_SCALE integers). */
export function isOnGrid(value: number, step: number): boolean {
  const valueScaled = Math.round(value * MARK_SCALE);
  const stepScaled = Math.round(step * MARK_SCALE);
  if (stepScaled <= 0) return false;
  return Math.abs(value * MARK_SCALE - valueScaled) <= 1e-6 && valueScaled % stepScaled === 0;
}

export function hasAtMostDecimals(value: number, maxDecimals: number): boolean {
  const factor = Math.pow(10, maxDecimals);
  return Number.isFinite(value) && Math.abs(value * factor - Math.round(value * factor)) < 1e-6;
}
