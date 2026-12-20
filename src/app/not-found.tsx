import Link from "next/link";
import { BrandLogo } from "@/components/shared/brand-logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-12 text-center">
      <BrandLogo className="mb-8" />
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-8">
        <p className="text-sm font-medium tabular-nums text-primary">404</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">Page not found</h1>
        <p className="mt-2 text-sm text-ink-muted">
          The page you’re looking for doesn’t exist or may have been moved.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover dark:text-canvas"
          >
            Go to MarkPilot
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-border bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted"
          >
            Open dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
