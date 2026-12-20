"use client";

import Link from "next/link";
import { ArrowRight, HardDrive } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { useStore } from "@/components/shared/store-provider";
import { MarksCalculator } from "@/features/calculator/marks-calculator";

export default function HomePage() {
  const { data } = useStore();

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 lg:px-8">
          <Link href="/" className="inline-flex shrink-0 items-center">
            <BrandLogo compact className="sm:hidden" />
            <BrandLogo className="hidden sm:inline-flex" />
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <ThemeToggle />
            <Link
              href="/subjects/"
              className="hidden sm:inline-flex min-h-[40px] items-center rounded-xl px-3 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
            >
              Subjects
            </Link>
            <Link
              href="/dashboard/"
              className="inline-flex min-h-[38px] sm:min-h-[40px] items-center gap-1 sm:gap-1.5 whitespace-nowrap rounded-xl bg-brand-gradient px-3 sm:px-4 text-xs sm:text-sm font-medium text-white shadow-sm transition-all hover:opacity-95 hover:shadow-md"
            >
              <span className="sm:hidden">Open</span>
              <span className="hidden sm:inline">Open workspace</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl min-w-0 px-3 py-6 sm:px-5 sm:py-8 lg:px-8 lg:py-12 space-y-8 sm:space-y-10">
        {/* Elevated editorial hero */}
        <section className="rounded-2xl sm:rounded-3xl border border-border bg-surface p-4 sm:p-8 lg:p-10 card-elevated space-y-4">
          <div className="max-w-3xl space-y-3 sm:space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-tint px-3 py-1 text-[11px] sm:text-xs font-medium text-accent-ink">
              80/20 Weighted Marks Planner
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Plan your marks.{" "}
              <span className="text-brand-gradient">Know your target.</span>
            </h1>
            <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
              Each mid-semester exam is worth{" "}
              <strong className="font-semibold text-ink">30 marks</strong>: written exam out of
              30 converted to 15 (odd scores{" "}
              <strong className="font-semibold text-ink">rounded up</strong> via{" "}
              <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs font-mono text-primary">
                ceil(raw ÷ 2)
              </code>
              ), assignment (max 5), and quiz (max 10). Your final score is{" "}
              <strong className="font-semibold text-ink">80%</strong> of your higher mid total
              plus <strong className="font-semibold text-ink">20%</strong> of your lower mid
              total.
            </p>
            <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-muted/70 px-3.5 py-2 text-xs text-ink-muted">
              <HardDrive className="h-3.5 w-3.5 shrink-0 text-accent-ink" aria-hidden="true" />
              <span>
                Runs entirely in your browser. Data stays on this device in{" "}
                <code className="font-mono text-ink">localStorage</code> and is not synced across
                devices.
              </span>
            </div>
          </div>
        </section>

        {/* Working calculator immediately available */}
        <section aria-label="Marks target calculator">
          <MarksCalculator
            canSave
            isGuest
            subjects={data.subjects}
            initialWholeMarksOnly={data.settings.wholeMarksOnly}
          />
        </section>

        {/* Quick navigation strip */}
        <section className="grid gap-4 border-t border-border pt-8 sm:grid-cols-3">
          <Link
            href="/dashboard/"
            className="rounded-2xl border border-border bg-surface p-5 card-elevated card-elevated-hover hover:border-primary/40"
          >
            <h2 className="text-sm font-semibold text-ink">Dashboard</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Track your weighted average, provisional Mid-1 scores, and targets across subjects.
            </p>
          </Link>
          <Link
            href="/subjects/"
            className="rounded-2xl border border-border bg-surface p-5 card-elevated card-elevated-hover hover:border-primary/40"
          >
            <h2 className="text-sm font-semibold text-ink">Subjects &amp; marks</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Add subjects individually or in bulk and record raw exam, assignment, and quiz marks.
            </p>
          </Link>
          <Link
            href="/reports/"
            className="rounded-2xl border border-border bg-surface p-5 card-elevated card-elevated-hover hover:border-primary/40"
          >
            <h2 className="text-sm font-semibold text-ink">Performance &amp; reports</h2>
            <p className="mt-1 text-xs text-ink-muted">
              Compare Mid-1 vs Mid-2 charts and export PDF or CSV academic summaries.
            </p>
          </Link>
        </section>
      </main>

      <footer className="border-t border-border py-6 text-center text-xs text-ink-muted">
        <div className="mx-auto max-w-6xl px-4 lg:px-8">
          MarkPilot · Calculated from marks entered by the student. Not an official record.
        </div>
      </footer>
    </div>
  );
}
