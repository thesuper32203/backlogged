# Design — backlogged

Locked design system. Every page redesign reads this before emitting code.
Genre: editorial · Theme: yc-editorial · Designed: 2026-05-28

## Genre
editorial

## Theme · yc-editorial
studied-DNA from Y Combinator's site (image reference).
Axes: light / italic-serif / warm

- `--color-paper`      oklch(0.96 0.012 88)   warm cream — page bg
- `--color-paper-2`    oklch(0.93 0.010 88)   card bg
- `--color-paper-3`    oklch(0.89 0.010 88)   hover / secondary bg
- `--color-ink`        oklch(0.12 0.005 80)   warm near-black
- `--color-ink-2`      oklch(0.48 0.005 80)   muted text
- `--color-rule`       oklch(0.80 0.008 88)   light warm border
- `--color-accent`     oklch(0.60 0.19 38)    YC orange — logo mark only, NEVER buttons
- `--color-accent-ink` oklch(0.97 0 0)        white on orange
- `--color-focus`      oklch(0.60 0.19 38)    orange focus ring (brief, acceptable)
- `--color-error`      oklch(0.55 0.22 25)    destructive red

## Orange discipline
Orange appears in exactly one place: the `backlogged` wordmark in the footer.
Never use it on CTAs, hover states, badges, or decorative fills.
Focus rings are orange because they're transient system feedback, not decoration.

## Typography
- Display: Cormorant Garamond (next/font), weight 400/700, normal + italic
  - Use for hero headlines only. Inline `<em>` provides italic emphasis within the headline.
- Body: Geist (via next/font), weight 400
- Mono: Geist Mono, weight 500/700 — wordmark and code labels
- Hero scale: clamp(3.5rem, 9vw, 7.5rem), line-height 0.92
- Body tracking: default (no letter-spacing adjustments)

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
- Primary: near-black bg + cream text · border-radius 0 · font-medium
  → renders via `buttonVariants({ size: "lg" })` — NO orange
- Secondary / ghost: transparent · hover shows `--color-paper-3`
- GitHub: `--color-paper-2` bg · 1px `--color-rule` border · hover `--color-paper-3`

## Macrostructure families
- Marketing (landing): Manifesto — centered Cormorant Garamond headline with inline italic `<em>`,
  generous whitespace, black footer distinct from cream page
- Auth (utility):      Utility Form — cream bg, 2px near-black top rule on card
- App pages (future):  Workbench — sidebar stays dark (sidebar tokens kept dark in globals.css)

## Footer
True black (`oklch(0.04 0 0)`) with three link columns (Product · Account · Legal).
Orange wordmark anchor-left. Hairline rule above copyright row.

## Per-page allowances
- Marketing pages MAY use Tier-A CSS enrichment
- Auth pages: typography only. No enrichment.
- App pages: function carries the page

## What pages MUST share
- Wordmark: `backlogged` in Geist Mono bold
- Orange accent: footer wordmark only (scarcity)
- Geist + Geist Mono for UI, Cormorant Garamond for hero display only
- Zero border-radius
- 1px rule dividers

## Exports
See tokens.css in this directory.
