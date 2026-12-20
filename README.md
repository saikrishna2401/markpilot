# MarkPilot

**Plan your marks. Know your target.**

MarkPilot is a **fully static, local-first** student target planner and academic performance tracker built with Next.js (`output: "export"`), React, strict TypeScript, Tailwind CSS v4, and Recharts. It requires **no backend, no database, no authentication, and no environment variables**.

All marks, subjects, targets, saved calculations, snapshots, and preferences stay in your browser’s `localStorage` and are **not synced across devices**. Use the JSON backup/restore tool in **Settings** to move data between browsers or devices.

## Marks Formula (Source of Truth)

Each mid-semester assessment is worth **30 marks**:

| Component | Entered marks | Contribution |
|---|---|---|
| Written exam | 0–30 (raw) | Raw ÷ 2 (max 15) |
| Assignment | 0–5 | Max 5 |
| Quiz | 0–10 | Max 10 |
| **Mid total** | | **Max 30** |

```text
Higher mid = max(Mid-1 total, Mid-2 total)
Lower mid  = min(Mid-1 total, Mid-2 total)
Final score (/30) = (Higher mid × 0.80) + (Lower mid × 0.20)
```

All calculations run locally using exact scaled-integer arithmetic in `src/lib/engine/`.

## Features

- **Mode A — I know Mid-1:** Calculates the exact minimum Mid-2 total required, minimum raw written exam marks, shortfall/max score for impossible targets, step-by-step explanation, and paginated Mid-2 component combinations with 5 sort criteria.
- **Mode B — I know my target:** Returns up to 5 distinct varied Mid-1 / Mid-2 total pairs (`Balanced`, `Lower Mid-1`, `Lower Mid-2`, `Mid-1 focused`, `Mid-2 focused`) with expandable component breakdowns and one-click transfer into the planner.
- **Whole marks only mode:** Enforces even raw written exam marks and integer assignment/quiz marks.
- **Dashboard & Subjects:** Unlimited subjects (individual or bulk add), search, sort, duplicate, delete with confirmation, Mid-1/Mid-2 entry cards with live raw→converted preview, provisional score labels (missing marks are never treated as zero), and unsaved-changes warnings.
- **Performance:** Fixed 0–30 Recharts visualizations (Mid-1 vs Mid-2, Current score vs Target, Progress over time) with **View as table** alternatives and editable target average.
- **History & Notifications:** Explicit **Save calculation**, filtering, side-by-side comparison of 2–3 saved calculations, and deduplicated status/completion notifications.
- **Reports:** Client-side CSV (UTF-8 with BOM, RFC 4180 quoting, formula-injection neutralization) and multi-page PDF exports (`jspdf` + `jspdf-autotable`) with the official disclaimer.
- **Local Backup & Themes:** Export/import JSON backups, clear all data confirmation, and persisted light/dark/system themes without initial flash.

## Local Commands

```bash
pnpm install
pnpm dev            # Local dev server
pnpm build          # Static production export into ./out
pnpm start          # Serve ./out locally at http://127.0.0.1:4173
pnpm lint           # ESLint
pnpm typecheck      # Strict TypeScript check
pnpm test           # Vitest unit & property tests
pnpm test:coverage  # Engine coverage report
pnpm test:e2e       # Playwright tests against static ./out build
```

## Static Deployment

Run `pnpm build` and deploy the generated **`out/`** directory to any static host (Vercel, Netlify, Cloudflare Pages, GitHub Pages, S3, or Nginx). No environment variables or server runtime are required.

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md)
- [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)
- [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)
