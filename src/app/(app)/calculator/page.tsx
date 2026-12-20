"use client";

import { useStore } from "@/components/shared/store-provider";
import { MarksCalculator } from "@/features/calculator/marks-calculator";

export default function CalculatorPage() {
  const { data } = useStore();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
          Calculator
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Plan with known Mid-1 marks or explore balanced Mid-1 / Mid-2 combinations. Save any
          calculation to your browser history.
        </p>
      </div>

      <MarksCalculator
        canSave
        subjects={data.subjects}
        initialWholeMarksOnly={data.settings.wholeMarksOnly}
      />
    </div>
  );
}
