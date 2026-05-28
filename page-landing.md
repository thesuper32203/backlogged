# backlogged — Landing Page

## Overview

The landing page is the public front door of the product. It lives at the root route `/` of the Next.js app and is the first screen any unauthenticated visitor sees. Its only job is to answer three questions in under thirty seconds — *what is backlogged, who is it for, and how do I try it* — and route the visitor into either the ticket catalog or signup.

This page is built **last** in the MVP build sequence (per [mvp-scope.md](mvp-scope.md)): until the core loop works, there is nothing to market. Once the catalog has ~20 reviewed tickets and the workspace round-trips end-to-end, this page is what turns the URL into a product.

The page is **public**. No auth required. The header changes shape if a logged-in user lands here (CTA flips from "Sign up" to "Open dashboard").

---

## Visitor Goals (in priority order)

The page is designed around what we want a visitor to do, in this order:

1. **Understand the product in one sentence.** Hero headline does this.
2. **See what a ticket looks like.** A sample ticket preview — the single thing that makes backlogged not-vaporware to a junior dev.
3. **Click "Browse tickets".** Anonymous catalog browse is the lowest-friction path to engagement (per [arch-auth.md](arch-auth.md): `/tickets` is public).
4. **Click "Sign up".** For visitors who want to actually start solving.

The primary CTA is **Browse tickets**, not Sign up, because anonymous browsing is gated behind nothing — friction is lower, the visitor sees the goods, and they convert to signup at the moment they actually want to start a ticket.

---

## Layout

Single-column scrollable page. Five sections stacked top to bottom.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  backlogged                                            [ Log in ] [ Sign up ]│  ← nav (sticky)
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│           Practice fixing real engineering tickets.                          │  ← hero
│           Real codebases. Real bugs. Real PRs.                               │
│                                                                              │
│           [ Browse tickets → ]   [ How it works ]                            │
│                                                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ──── How it works ────                                                     │  ← three-step
│                                                                              │
│   1. Pick a ticket          2. Fix it in the browser     3. Submit & grade   │
│   from a real open-         in our workspace. No         Server-side checks  │
│   source project.           setup. No cloning.           verify your fix.    │
│                                                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ──── A ticket looks like this ────                                         │  ← sample
│                                                                              │
│   ┌────────────────────────────────────────────────────────────────────┐    │
│   │  TICK-107   ●●○ medium   bug   frontend                            │    │
│   │  Fix the broken Submit button on the settings page                 │    │
│   │                                                                    │    │
│   │  When users click Submit on /settings, the form data is lost…      │    │
│   │  Files: SettingsPage.jsx, Settings.css, Button.jsx 🔒              │    │
│   └────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ──── Who it's for ────                                                     │  ← audience
│                                                                              │
│   Junior developers who can write code but haven't yet worked inside a       │
│   real codebase. backlogged closes that gap — the shape of real work         │
│   without the friction of cloning, configuring, and running a project        │
│   locally.                                                                   │
│                                                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│           Ready to ship your first PR?                                       │  ← final CTA
│                                                                              │
│           [ Browse tickets → ]                                               │
│                                                                              │
├──────────────────────────────────────────────────────────────────────────────┤
│  backlogged   ·   © 2026   ·   Privacy   ·   Terms   ·   Contact            │  ← footer
└──────────────────────────────────────────────────────────────────────────────┘
```

Hero is full-viewport-height on desktop, ~70vh on mobile. Subsequent sections size to their content.

---

## Section Breakdown

| Section | Purpose | Content |
|---|---|---|
| Nav | Persistent navigation | Logo (→ `/`), `Browse tickets` link (→ `/tickets`), `Log in` (→ `/login`), `Sign up` (→ `/signup`). Sticky on scroll. Authenticated visitors see `Open dashboard` (→ `/app/tickets`) instead of `Log in` / `Sign up`. |
| Hero | One-sentence pitch + primary CTA | Headline (≤ 10 words), one-line subhead, two buttons: `Browse tickets` (primary, → `/tickets`) and `How it works` (secondary, anchor scroll). |
| How it works | Three-step explainer | Three short paragraphs side-by-side, numbered. No icons in v1. |
| Sample ticket | The visceral "oh, this is real" moment | One static ticket card that mirrors the card design used on `/tickets`. **Real ticket from the seeded set**, not Lorem Ipsum. |
| Who it's for | Audience self-identification | Single paragraph. The same prose as the audience paragraph in [arch-overview.md](arch-overview.md), kept consistent on purpose. |
| Final CTA | Capture the visitor who scrolled to the bottom | One headline + one button (`Browse tickets`). Same destination as the hero CTA — repeat the action, don't multiply choices. |
| Footer | Legal + contact | Copyright, Privacy link, Terms link, Contact link. Privacy and Terms are placeholders for v1. |

---

## Component Breakdown

```
<LandingPage>                              // route component at /
├── <LandingNav>                           // sticky header
├── <HeroSection>
│   ├── <HeroHeadline>
│   └── <HeroCTAs>
├── <HowItWorksSection>
│   └── <HowItWorksStep> (×3)
├── <SampleTicketSection>
│   └── <TicketCard>                       // ← same component used on /tickets
├── <AudienceSection>
├── <FinalCTASection>
└── <LandingFooter>
```

`<TicketCard>` is **shared with the ticket browser** at `/tickets` — same component, same props. Reuse keeps the sample on the landing page truthful: what the visitor sees here is exactly what they see one click later. The sample's data is hardcoded for now (one well-chosen reviewed ticket from the seed set), not fetched live.

---

## CTAs and Routing

| Button | Destination | Visible when |
|---|---|---|
| Hero `Browse tickets` | `/tickets` | Always |
| Hero `How it works` | `#how-it-works` anchor | Always |
| Nav `Browse tickets` | `/tickets` | Always |
| Nav `Log in` | `/login` | Logged-out only |
| Nav `Sign up` | `/signup` | Logged-out only |
| Nav `Open dashboard` | `/app/tickets` | Logged-in only |
| Final CTA `Browse tickets` | `/tickets` | Always |
| Footer `Privacy` | `/privacy` (placeholder page) | Always |
| Footer `Terms` | `/terms` (placeholder page) | Always |
| Footer `Contact` | `mailto:` link | Always |

The auth-state detection happens server-side in the Next.js route component using the Supabase session cookie (per [arch-auth.md](arch-auth.md)) so the nav renders the correct shape on first paint — no flash of "Sign up" before swapping to "Open dashboard".

---

## Content / Copy Direction

Voice: confident, plain, present-tense. The page is for someone who can write code but hasn't shipped a PR. Don't talk down to them, don't oversell, don't say "powerful" or "revolutionary" or anything else a SaaS landing page would say.

Working copy (subject to a real copy pass during build):

- **Hero headline:** "Practice fixing real engineering tickets."
- **Hero subhead:** "Real codebases. Real bugs. Real PRs."
- **Step 1:** "Pick a ticket from a real open-source project."
- **Step 2:** "Fix it in the browser in our workspace. No setup. No cloning."
- **Step 3:** "Submit and the server checks your fix end-to-end."
- **Audience paragraph:** Lifted verbatim from the "What backlogged Is" paragraph in [arch-overview.md](arch-overview.md), second paragraph. Single source of truth for how we describe the audience.
- **Final CTA headline:** "Ready to ship your first PR?"

All copy is plain text in the component, not pulled from a CMS in v1. A CMS or i18n layer is a v2 concern.

---

## SEO and Meta

The landing page is the only SEO-relevant page in the product (per [arch-overview.md](arch-overview.md), the workspace is desktop-only and the catalog is dynamic). Server-side rendered through Next.js App Router — that's why Next.js was chosen over Vite for the framework.

```html
<title>backlogged — Practice fixing real engineering tickets</title>
<meta name="description" content="Browse real tickets from open-source codebases. Fix them in the browser. backlogged is the practice layer between bootcamp and your first PR." />
<meta property="og:title" content="backlogged" />
<meta property="og:description" content="Practice fixing real engineering tickets. Real codebases. Real bugs. Real PRs." />
<meta property="og:image" content="/og-image.png" />   <!-- TBD, static 1200×630 -->
<link rel="canonical" href="https://backlogged.dev/" />
```

The OG image is a single static file in `/public`. No dynamic OG generation in v1.

---

## Responsive Behavior

The landing page is **fully mobile-responsive** — unlike the workspace (which is desktop-only per [page-ticket-workspace.md](page-ticket-workspace.md)). A phone visitor must be able to read every section, tap any CTA, and complete the signup flow on mobile. They can't *solve a ticket* on mobile, but they can sign up and browse the catalog from one.

Breakpoints follow the rest of the app:

| Viewport | Layout shift |
|---|---|
| ≥ 1024px | Three-step "How it works" row is horizontal; nav is full-width with all links visible. |
| 640–1023px | Three-step row stacks vertically; nav shows logo + hamburger. |
| < 640px | All sections are single-column. Hero shrinks to ~70vh. Buttons are full-width within their container. |

Mobile visitors who tap `Browse tickets` see the mobile-responsive `/tickets` page. If they then tap a ticket, they land on the desktop-only workspace gate (per [page-ticket-workspace.md](page-ticket-workspace.md)) and see the "open on a computer" screen.

---

## State Management

Essentially none. The landing page is server-rendered and static. The only client state is the mobile nav's open/closed boolean. No API calls except the implicit Supabase session check that runs in the server component to decide nav shape.

No analytics in v1. No cookie banner in v1 (no tracking → no banner needed). Both arrive in v2 when there's something worth measuring and a privacy policy to point at.

---

## Performance Budget

The landing page is the SEO + conversion surface — it should load fast.

| Metric | Target |
|---|---|
| LCP (Largest Contentful Paint) | < 1.5s on a 4G connection |
| CLS (Cumulative Layout Shift) | < 0.05 |
| Total page weight (initial) | < 200KB |
| Number of network requests on first paint | ≤ 8 |

Achievable because: no JS framework chrome below the Next.js runtime, no images larger than the OG static, no third-party scripts in v1 (no analytics, no chat widget, no cookie banner).

---

## Out of Scope for v1

| Feature | Why deferred |
|---|---|
| Testimonials / social proof | No real users yet. Adding fake quotes is worse than no quotes. |
| Demo video | Requires a polished workspace and editing work. The static sample ticket card carries the same weight at 1% of the effort. |
| Pricing section | Nothing to charge for ([mvp-scope.md](mvp-scope.md)). |
| Blog / changelog | Nothing to blog about yet. |
| Logos of "companies our users went to" | No alumni. Truth-first. |
| Email capture / waitlist | Sign-up is live from day one — no waitlist needed. |
| Animations and scroll effects | LCP > engagement-tricks. Add later only if A/B testing justifies. |
| Dark mode toggle | Whole site is one theme in v1 (decided in the design pass during build). |
| Internationalization | English-only for v1. |
| CMS-driven copy | Hardcoded strings. No CMS until a non-engineer needs to edit them. |

---

## Key Rules

- The landing page exists to route visitors to `/tickets` or `/signup`. It is not a brochure.
- The sample ticket on the page is a **real reviewed ticket** from the seed set, not a mock. Truth on the front page matters.
- `<TicketCard>` on this page is the same component used on `/tickets`. Don't fork it for a "fancier" landing version.
- No third-party scripts in v1. No analytics, no chat, no cookie banner.
- Server-rendered for SEO. The Supabase session check happens server-side so the nav doesn't flicker.
- The page is fully mobile-responsive even though the workspace is desktop-only.

---

## Open Questions

- **Domain.** The doc assumes `backlogged.dev`. Domain isn't actually purchased yet. Decide before launch.
- **Privacy / Terms pages.** Placeholder routes in the footer. Real legal copy is needed before public launch — either drafted by us, generated from a template, or written by a lawyer. Not a v1 design problem but blocks public launch.
- **OG image.** Static 1200×630 referenced in the meta block. Needs to be produced during the build pass; no design exists yet.
- **Which seed ticket is featured.** The sample ticket card hardcodes a specific reviewed ticket. The choice — which ticket best represents the product to a stranger — happens after the seed set is reviewed.
