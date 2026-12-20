# MarkPilot — Design System

Warm paper, deep ink, and cobalt academic editorial system with persisted light, dark, and system themes.

## Color Tokens (`src/styles/globals.css`)

| Token | Light | Dark | Usage |
|---|---|---|---|
| `canvas` | `#F5F3EE` | `#141A23` | Page background |
| `surface` | `#FFFFFF` | `#1D2530` | Cards, inputs, tables |
| `surface-muted` | `#ECE9E2` | `#28323F` | Secondary panels, table headers |
| `ink` | `#202B3C` | `#F1F4F8` | Primary text |
| `ink-muted` | `#526174` | `#B1BECE` | Supporting copy |
| `border` | `#D7D4CC` | `#3A4655` | Hairline dividers |
| `primary` | `#244FC2` | `#91ACFF` | Actions, active nav |
| `success` | `#08765F` | `#64D6B2` | Secured / achievable |
| `warning` | `#915A08` | `#F3C36B` | High effort / unsaved changes |
| `danger` | `#B13B42` | `#FF9399` | Impossible / destructive |

## Typography & Layout

- Font: **Inter** (`next/font/google`), with `tabular-nums` on marks, totals, tables, and charts.
- Spacing: 8 px grid (4 px fine adjustments), 8–12 px corner radii.
- Minimum 44 × 44 px touch targets and 16 px input text on mobile.
- Signature components: `BrandLogo` (overlapping two-bar 80/20 geometric mark), `ScoreCompositionBar`, `WeightedResultStrip`, and `StatusBadge` (always icon + text + tinted background).
- Accessibility: Skip link, semantic landmarks, live status regions, keyboard focus rings, dialog focus trap/restoration, and `prefers-reduced-motion` support.
