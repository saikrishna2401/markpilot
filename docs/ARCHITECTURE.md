# MarkPilot — Architecture

MarkPilot runs 100% in the browser as a statically exported Next.js App Router application (`out/`).

```mermaid
flowchart LR
  UI["App Router Pages\n(Landing, Dashboard, Subjects,\nCalculator, Performance, History,\nReports, Settings)"] --> Store["StoreProvider\n(React Context)"]
  UI --> Calc["MarksCalculator\n(Mode A & Mode B)"]
  Calc --> Engine["src/lib/engine/\n(Pure TS Exact Integer Engine)"]
  Store --> Storage["src/lib/storage/store.ts\n(localStorage v1 + JSON Backup)"]
  Store --> Analytics["src/lib/analytics/summary.ts\n(Provisional & Average Rules)"]
  UI --> Reports["src/lib/reports/\n(Client-side CSV & PDF)"]
  Analytics --> Engine
  Reports --> Analytics
```

## Key Layers

- **`src/lib/engine/`** — Framework-independent calculation engine (`rules.ts`, `math.ts`, `validation.ts`, `combinations.ts`, `solver.ts`). Uses exact integer scaling (`MARK_SCALE = 100`, `FINAL_SCALE = 10000`).
- **`src/lib/storage/store.ts`** — Pure state transitions for subjects, marks, snapshots, saved calculations, notifications, and settings, persisted to `localStorage` with schema sanitization and graceful recovery.
- **`src/lib/analytics/summary.ts`** — Derives subject status, provisional labels, averages, highest/lowest scores, and improvement gaps without ever counting missing marks as zero.
- **`src/lib/reports/`** — Generates RFC 4180 formula-safe CSV files (with UTF-8 BOM) and multi-page landscape PDF reports client-side.
- **`scripts/serve-out.mjs`** — Zero-dependency static HTTP server for local preview and Playwright tests against `./out`.
