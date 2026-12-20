# MarkPilot — Acceptance Checklist

| Criterion | Status | Verification |
|---|---|---|
| Static production build (`out/`) with no backend or `.env.local` | Verified | `pnpm build` succeeds cleanly |
| No authentication / login / signup screens; immediate planner | Verified | `/` renders full interactive calculator immediately |
| No Supabase packages or server-only imports in app | Verified | `@supabase/*` removed from `package.json` |
| Exact 80/20 weighted calculation & raw ÷ 2 exam conversion | Verified | `src/lib/engine/engine.test.ts` (41 tests + fast-check) |
| Engine coverage ≥ 95% lines & branches | Verified | 99.91% lines, 95.8% branches, 100% functions |
| Both Mode A and Mode B with 5 distinct target-only pairs | Verified | Engine tests + UI calculator |
| Whole-marks mode and fixed Mid-2 components | Verified | Engine tests + UI calculator |
| `localStorage` persistence across page reloads | Verified | `src/lib/storage/store.test.ts` + Playwright E2E |
| Missing marks treated as blank (not zero) | Verified | `summary.ts` + `csv.test.ts` + UI |
| Clear UI notice that data stays in current browser | Verified | Header, sidebar, landing page, settings page |
| CSV formula-injection protection & UTF-8 BOM | Verified | `src/lib/reports/csv.test.ts` |
| PDF multi-page export with disclaimer | Built | `src/lib/reports/pdf.ts` (manual download spot-check recommended) |
| Recharts visualizations with table alternatives (0–30 scale) | Built | `src/app/(app)/performance/page.tsx` |
| Responsive layout, mobile drawer, dark/light/system themes | Built | `AppShell` + `ThemeProvider` + E2E check |
