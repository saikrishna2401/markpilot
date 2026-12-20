# MarkPilot — Assumptions & Design Decisions

## Static Local-First Architecture
- MarkPilot is deployed as a **fully static website** (`output: "export"`, `trailingSlash: true`, `images: { unoptimized: true }`).
- No Supabase project, Docker container, database server, authentication screen, API key, or `.env.local` file is required.
- All user data (`settings`, `subjects`, `snapshots`, `calculations`, `notifications`) is stored in browser `localStorage` under `markpilot-data-v1`. Data stays on the current browser and is **not synced across devices**.
- Existing `supabase/` SQL migration and RLS test files from the initial full-stack phase were left untouched on disk and are **not linked, pushed, or imported** by the application.
- Subject detail pages use `/subjects/detail/?id=<uuid>` (query parameter inside a `<Suspense>` boundary) so unlimited user-created subjects work cleanly on any static host without server-side dynamic route resolution.

## Calculation Engine & Precision
- All scoring rules live in a single validated configuration object (`DEFAULT_RULES`) in `src/lib/engine/rules.ts`.
- Written exam marks are entered on the raw 0–30 scale (step `1` by default, or even integers in **Whole marks only** mode) and converted via `writtenExam / 2` to 0–15.
- Assignment (0–5) and quiz (0–10) accept increments of `0.5` by default, or `1` in **Whole marks only** mode.
- Internally, component marks and mid totals use exact integers scaled by `100` (hundredths), and final scores/targets use exact integers scaled by `10000` (ten-thousandths). Zero floating-point rounding occurs before comparing scores to targets.
- `ENGINE_VERSION` is recorded in every saved calculation snapshot.

## Data Semantics
- Blank/null marks mean **not entered**, never `0`. Genuine `0` values are stored and treated as `0`.
- Provisional averages include complete Mid-1-only subjects, clearly labelled **Provisional**. Subjects with no complete mid are excluded from averages.
- Calculations are saved only when the student clicks **Save calculation**.
- Notifications are created only when a saved subject changes status or completes its final score, deduplicated by `eventKey`.
- CSV exports prepend a UTF-8 BOM, follow RFC 4180 quoting, and neutralize formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`).
- PDF reports are generated directly in the browser with `jspdf` and `jspdf-autotable`.
- Every report includes: *"Calculated from marks entered by the student. Not an official record."*
