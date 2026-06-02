# Design — backlogged

Locked design system. Every page redesign reads this before emitting code.
Genre: modern-minimal · Theme: dark-orange · Designed: 2026-06-02

## Genre
modern-minimal (dev tool)

## Theme · dark-orange
Dark charcoal background, near-white text, YC orange as the primary action color.
Axes: dark / geometric-sans / warm

- `--color-paper`      oklch(0.12 0.005 265)  dark charcoal — page bg
- `--color-paper-2`    oklch(0.17 0.005 265)  card bg
- `--color-paper-3`    oklch(0.22 0.005 265)  hover / secondary bg
- `--color-ink`        oklch(0.95 0 0)          near white
- `--color-ink-2`      oklch(0.60 0 0)          muted text
- `--color-rule`       oklch(0.26 0.005 265)   dim border
- `--color-accent`     oklch(0.60 0.19 38)     YC orange — CTAs, highlights, active states
- `--color-accent-ink` oklch(0.97 0 0)          white on orange
- `--color-focus`      oklch(0.60 0.19 38)     orange focus ring
- `--color-error`      oklch(0.55 0.22 25)     destructive red
- `--color-success`    oklch(0.58 0.15 145)    green — test pass indicators

## Orange discipline
Orange is the primary action color. Use for:
- CTAs (primary buttons, main call-to-action links)
- Hero accent words (e.g. the word "formidable")
- Step numbers / key highlights
- Active/selected states
- Focus rings (transient — always acceptable)

Do NOT use orange for: decorative fills, secondary text, dividers, badges that aren't actions.

## Typography
- Display: Geist (via next/font), weight 700 — bold geometric sans, large sizes
- Body: Geist (via next/font), weight 400
- Mono: Geist Mono, weight 500/700 — wordmark, code labels, filenames
- Hero scale: clamp(2.5rem, 6.5vw, 5.5rem), weight 700, line-height 0.95
- Body tracking: default (no letter-spacing adjustments)
- Cormorant Garamond: retired. Do not use for display or body text.

## Radius
Zero everywhere. `--radius: 0rem`. No softening.

## Motion
No animation library. CSS transition only.
- Duration: 150ms on color / opacity changes
- Easing: cubic-bezier(0.16, 1, 0.3, 1)
- Reduced-motion: respect prefers-reduced-motion

## Microinteractions
- Silent success (no toasts)
- Focus rings: orange, instant, 2px solid
- Input focus: 1px accent border + orange ring/30
- Hover: 150ms opacity or color transition only

## CTA voice
- Primary: `bg-orange text-orange-foreground hover:opacity-90 transition-opacity` — zero radius
- Secondary / ghost: transparent · hover shows `--muted` bg
- `--primary` maps to orange, so `buttonVariants({ variant: "default" })` also renders orange

## Macrostructure families
- Marketing (landing): Marquee Hero — split two-column layout, bold left headline with orange
  accent word, code diff mockup right column (hidden on mobile)
- Auth (utility): Utility Form — dark bg, 2px orange top rule on card
- App pages: Workbench — sidebar very dark (oklch 0.08), main content area dark charcoal

## Footer
Near-black (`oklch(0.06 0 0)`) with three link columns (Product · Account · Legal).
Orange wordmark anchor-left. Hairline rule (`oklch(0.20 0 0)`) above copyright row.
Muted text at oklch(0.50 0 0), section headers at oklch(0.42 0 0).

## Per-page allowances
- Marketing pages MAY use code snippet / diff enrichment (Tier-A CSS — no external assets)
- Auth pages: typography only. No enrichment.
- App pages: function carries the page

## What pages MUST share
- Wordmark: `backlogged` in Geist Mono bold, orange (`text-orange`)
- Orange accent: CTAs, active states, hero accent word (strategic, not saturating)
- Geist for all text (no Cormorant)
- Zero border-radius
- 1px rule dividers

## Exports
See tokens.css in this directory.
