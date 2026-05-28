# backlogged — Dashboard (Ticket Feed)

## Overview

The dashboard is the authenticated user's home page in the product. It lives at `/app/tickets` and is the page a signed-in user lands on after logging in, after verifying their email, or after closing a workspace. It does three things, in this priority order:

1. **Show the user their progress** — a compact stats summary at the top (completed count, last solved, languages touched).
2. **Show every ticket they can attempt**, with completion state visible per card.
3. **Let them narrow the list** — by completion, difficulty, type, surface, language.

The page is fully spec'd here for the post-MVP feature surface. **What actually ships in v1 is a strict subset** — see the "MVP vs v2" section below. Per [mvp-scope.md](mvp-scope.md), MVP ships only the "Hide completed" toggle; the full filter rail and stats summary come later.

There is also a **public** ticket browser at `/tickets` covered by [arch-auth.md](arch-auth.md). It's a thin variant of this page — no stats summary, no completion indicators, every card's CTA routes to `/login?redirect=/app/tickets/<slug>`. Same component tree, different visibility flags. The public variant is described in the "Public `/tickets` variant" section at the bottom.

---

## Visitor Goals

What a signed-in user is trying to do when they hit this page:

1. **Find a ticket to start.** Either pick up where they left off (recently viewed) or pick something new at their difficulty.
2. **See what they've already done.** Completion indicators on each card, summary number at the top.
3. **Filter to a kind of work they want practice on** — bugs only, refactors only, Python only, etc. (v2 only — MVP has no filters beyond "Hide completed.")

The page is **not** a marketing surface. The user has already signed up. There is no hero, no CTA above the fold. The page gets out of the way and lets them pick a ticket.

---

## Layout

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  backlogged                                            user_a8f2d1   [ ▼ ]   │  ← app header
├──────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌────────────────────┐ ┌────────────────────┐ ┌────────────────────┐      │  ← stats row
│   │                    │ │                    │ │                    │      │     (v2)
│   │  3                 │ │  TICK-107          │ │  JS · PY · JV      │      │
│   │  completed         │ │  last solved       │ │  languages         │      │
│   │                    │ │  2 days ago        │ │  worked on         │      │
│   └────────────────────┘ └────────────────────┘ └────────────────────┘      │
│                                                                              │
│   ────── Tickets ─────────────────────────────────────────  [ Sort ▾ ]      │
│                                                                              │
│   Filters:  [ Difficulty ▾ ]  [ Type ▾ ]  [ Surface ▾ ]  [ Language ▾ ]     │  ← filter rail
│             [ Hide completed ]                          [ Clear all ]        │     ([Hide completed]
│                                                                              │      is MVP, rest is v2)
│   ┌────────────────────────────────────────────────────────────────────┐    │
│   │  ✓  TICK-107   ●●○ medium   bug · frontend                    →    │    │  ← ticket card
│   │     Fix the broken Submit button on the settings page              │    │     (with completion ✓)
│   │     react · 4 files                                                │    │
│   └────────────────────────────────────────────────────────────────────┘    │
│   ┌────────────────────────────────────────────────────────────────────┐    │
│   │     TICK-108   ●○○ easy     bug · frontend                    →    │    │
│   │     Resolve typo in the dashboard header                           │    │
│   │     react · 2 files                                                │    │
│   └────────────────────────────────────────────────────────────────────┘    │
│   ┌────────────────────────────────────────────────────────────────────┐    │
│   │     TICK-109   ●●● hard     refactor · frontend               →    │    │
│   │     Extract the settings form into a hook                          │    │
│   │     react · 3 files                                                │    │
│   └────────────────────────────────────────────────────────────────────┘    │
│                                                                              │
│                          [ Load more ]                                       │
│                                                                              │
└──────────────────────────────────────────────────────────────────────────────┘
```

Max content width 960px, centered. Stats row stretches edge-to-edge of that container. Ticket cards are full-width within the container.

---

## App Header

The dashboard is the first authenticated page that needs a persistent header. The workspace at [page-ticket-workspace.md](page-ticket-workspace.md) deliberately strips chrome; every other `/app/*` page uses this header.

| Element | Purpose | Behavior |
|---|---|---|
| Logo (left) | Brand + home | Links to `/app/tickets`. |
| Username (right) | Identity | Reads from `profiles.username` (auto-generated `user_<id-prefix>` per [arch-auth.md](arch-auth.md)). |
| `▼` Menu (right) | User actions | Click opens a small dropdown: `Sign out`. Future v2 entries: `Settings`, `Account`. |

The header is **not** shown on the workspace itself (`/app/tickets/[id]`) so the workspace can render the focused single-action header from [page-ticket-workspace.md](page-ticket-workspace.md).

---

## Stats Summary (v2)

Three cards stretching the full width of the container. Each is a static read of one fact about the user.

| Card | Source | Empty state |
|---|---|---|
| **Completed** | `COUNT(*) FROM completed_tickets WHERE user_id = ?` | "0 completed — start your first ticket below." |
| **Last solved** | `SELECT ticket.slug, completed_at FROM completed_tickets JOIN tickets … ORDER BY completed_at DESC LIMIT 1` | "No tickets solved yet." |
| **Languages** | `SELECT DISTINCT language FROM completed_tickets JOIN tickets …` | "Pick a ticket to see your languages here." |

Deliberately small surface. No streak. No XP. No level. No "rank in your cohort." Per [mvp-scope.md](mvp-scope.md), gamification is out of scope for v1 *and* the v2 first cut described here — those land later only if usage data tells us they're worth adding.

**MVP note:** the stats row is **not in MVP**. v1 ships with the stats row hidden. The page goes straight from the app header to the ticket list. Same component tree; the `<StatsRow>` component returns `null` when a `featureFlags.dashboardStats` flag is off.

---

## Ticket Card

A single component, reused on:

- The dashboard (`/app/tickets`) — this doc
- The public ticket browser (`/tickets`) — variant section below
- The landing page sample (`/`) — see [page-landing.md](page-landing.md)

```
┌────────────────────────────────────────────────────────────────────┐
│  ✓  TICK-107   ●●○ medium   bug · frontend                    →    │
│     Fix the broken Submit button on the settings page              │
│     react · 4 files                                                │
└────────────────────────────────────────────────────────────────────┘
```

| Field | Shown when | Notes |
|---|---|---|
| Completion check (`✓`) | Authenticated AND `completed_tickets` row exists for (user, ticket) | Hidden on `/tickets` (public). |
| Slug | Always | `TICK-107`, monospace, muted color. |
| Difficulty dots | Always | Three-dot pattern from [page-ticket-workspace.md](page-ticket-workspace.md): `●○○` easy / `●●○` medium / `●●●` hard. Filled dots use the accent color. |
| Type + surface | Always | `bug · frontend`. Pulled from the new `type` (bug/feature/refactor/edge_case) and `surface` (frontend/backend/fullstack) columns per [file-routing.md](file-routing.md). |
| Title | Always | Single line, truncates with ellipsis. |
| Sandpack template + file count | Always | `react · 4 files`. Quick scannable signal of scope. |
| Arrow (`→`) | Always | Affords clickability. The whole card is the click target, not just the arrow. |

**Click behavior:**

- Authenticated: navigates to `/app/tickets/<slug>` (workspace).
- Anonymous on `/tickets`: navigates to `/login?redirect=/app/tickets/<slug>`.

Routes use the human-readable slug per the updated convention in [file-routing.md](file-routing.md). Server resolves slug → UUID at request entry.

---

## Filters and Sort

| Surface | Status |
|---|---|
| Hide completed (single toggle) | **MVP** |
| Sort dropdown | **MVP** (single sensible default — see below) |
| Difficulty filter | v2 |
| Type filter | v2 |
| Surface filter | v2 |
| Language filter | v2 |
| Clear all filters | v2 (only useful when there are multiple filters) |

### MVP filter rail

For v1, the entire filter rail collapses to a single control:

```
[ ☐ Hide completed ]
```

When checked, tickets the current user has in `completed_tickets` are hidden. State persists in the URL (`?hide_completed=true`) so deep links survive refresh.

### v2 filter rail (full design)

Four dropdowns plus the toggle:

```
[ Difficulty ▾ ]  [ Type ▾ ]  [ Surface ▾ ]  [ Language ▾ ]   [ ☐ Hide completed ]    [ Clear all ]
```

Each dropdown is **multi-select** — a user might want both `easy` and `medium`, or both `bug` and `feature`. Default state is "All", meaning no rows filtered out for that dimension.

| Dropdown | Options | Source |
|---|---|---|
| Difficulty | `easy`, `medium`, `hard` | `tickets.difficulty` |
| Type | `bug`, `feature`, `refactor`, `edge_case` | `tickets.type` (per the new split in [file-routing.md](file-routing.md)) |
| Surface | `frontend`, `backend`, `fullstack` | `tickets.surface`. v1: only `frontend` ever appears. |
| Language | `python`, `java`, `javascript` | Derived: `backend_language` for backend tickets; `javascript` for frontend tickets; both for fullstack. |

All filter state lives in the URL — `?difficulty=easy,medium&type=bug&surface=frontend&hide_completed=true`. Server reads the query string and does the filtering in SQL. No client-side filter list.

### Sort

One dropdown, four options. **MVP**:

| Option | Order |
|---|---|
| Recommended (default) | Server-side scored ranking — see below. MVP falls back to `Newest` since the scoring inputs depend on completion data we don't have yet at launch. |
| Newest | `created_at DESC` |
| Easiest first | `difficulty ASC, created_at DESC` |
| Hardest first | `difficulty DESC, created_at DESC` |

Sort state also lives in the URL (`?sort=newest`).

### Recommended Sort — Scoring

The "Recommended" sort runs per-user and is the default the dashboard loads with. The intent is to surface a ticket the user is likely to *start*, not just one they're likely to complete. Two principles:

1. **Continue what you started.** If the user has open work (submitted but not completed), bring those to the top.
2. **Match the user's level and language.** Don't show a junior dev five `hard` Java tickets when they've only done two `easy` JavaScript ones.

The score is a sum of five weighted components, computed per candidate ticket (excluding tickets in `completed_tickets` for this user).

| Component | Weight | When it fires |
|---|---:|---|
| **In-progress boost** | +50 | The user has at least one row in `submissions` for this ticket but no row in `completed_tickets`. |
| **Language match** | +20 | The ticket's language is one of the user's top-2 languages by completion count. |
| **Difficulty match** | +25 | The ticket's `difficulty` matches the user's *current band* (see below). |
| **Difficulty adjacent** | +10 | The ticket's `difficulty` is one band off from the current band (e.g. `medium` when the user is in `easy`). |
| **Variety bonus** | +5 | The ticket's `type` differs from the user's most-recently-completed ticket's `type`. Prevents serving five `bug` tickets in a row. |
| **Recency tail** | +1 per week newer than 30 days old, capped at +10 | Small lean toward fresh tickets, doesn't overwhelm the other signals. |

**Current difficulty band** is derived from the user's last 5 completed tickets:

| User state | Band |
|---|---|
| 0 completions | `easy` |
| Last 5 mostly `easy` (≥3) | `easy` |
| Last 5 mostly `medium` (≥3) | `medium` |
| Last 5 mostly `hard` (≥3) | `hard` |
| Otherwise (mixed) | The mode of the last 5, ties broken by hardest |

**Tie-breaking:** equal scores sort by `created_at DESC` so newer tickets win.

**Pseudocode for the query layer:**

```python
def recommended_sort(user_id: str, candidates: list[Ticket]) -> list[Ticket]:
    profile = compute_user_profile(user_id)
    #   profile.top_languages: list[str]      (top 2 by completed count)
    #   profile.band:          'easy'|'medium'|'hard'
    #   profile.last_type:     str | None
    #   profile.in_progress:   set[ticket_id] (submitted, not completed)

    def score(t: Ticket) -> int:
        s = 0
        if t.id in profile.in_progress:               s += 50
        if t.language in profile.top_languages:       s += 20
        if t.difficulty == profile.band:              s += 25
        elif adjacent(t.difficulty, profile.band):    s += 10
        if profile.last_type and t.type != profile.last_type:  s += 5
        s += recency_bonus(t.created_at)              # 0..10
        return s

    return sorted(candidates, key=lambda t: (-score(t), -t.created_at))
```

`compute_user_profile` is one query per user per request, cached in the request scope. The scoring itself runs in the SQL ORDER BY when feasible, or in Python on the API server if the WHERE clauses get too complex.

**MVP behavior:** at launch there are no completions yet, so for every user `profile.top_languages == []`, `profile.band == 'easy'`, `profile.in_progress == ∅`. The score collapses to `(25 if difficulty == 'easy' else 10 if difficulty == 'medium' else 0) + recency_bonus`. The default sort effectively becomes "easy tickets first, then newest." That's a reasonable default for a brand-new user on day one, so MVP can ship the algorithm as-is rather than substituting a fallback.

---

## Pagination — Load More

20 tickets per page. Server returns `{ tickets: [...], hasMore: boolean, nextCursor: string | null }`. The "Load more" button is shown only when `hasMore` is true. Clicking it appends the next page to the existing list — no full page swap.

Cursor-based, not offset-based (`?cursor=<opaque>`), so newly-inserted tickets from the pipeline don't shift the page mid-scroll. The cursor encodes `(created_at, id)` so it's stable under inserts.

For MVP with ~20 reviewed tickets at launch, the "Load more" button will rarely be visible. The pagination layer exists so the page doesn't need rebuilding when the catalog grows.

Infinite scroll was considered and rejected: keyboard users can't reach the footer, accessibility audits hate it, and the "Load more" button gives the user a clear control over when to fetch.

---

## Empty State

The list is empty when:

1. No tickets exist in the DB (would mean the seed pipeline hasn't run; effectively impossible in prod).
2. The user's filters have ruled everything out.

The two empty states render differently:

| Trigger | Render |
|---|---|
| Truly empty catalog | "No tickets yet. Check back soon." Minimal, no action button. |
| Filters ruled everything out | "No tickets match these filters. \[ Clear all \]" The action button clears all filter params from the URL and rerenders. |

---

## Loading State

The dashboard renders in two phases:

1. **Server render** (Next.js App Router) — the page shell, app header, stats row (cached for the user), and the first page of tickets render server-side. First paint includes real content.
2. **Client interaction** — filter changes, sort changes, "Load more" — all fire client-side fetches against the API.

While the client fetch is in flight after a filter change, the ticket list section dims to ~60% opacity and a small inline spinner appears under the sort dropdown. The cards already on screen do **not** disappear — they update in place. This avoids the user thinking the page broke.

If the client fetch takes longer than 4 seconds, surface "Still loading…" under the spinner.

---

## Error States

| Error | Trigger | UX |
|---|---|---|
| Initial list fetch fails | Server-render API call errors | Page renders shell + an inline error in the list area: "Couldn't load tickets. \[ Retry \]". Stats row still renders (separate query). |
| Filter change fetch fails | Client-side fetch after filter change errors | Cards stay on screen, banner above the list: "Filter didn't apply. \[ Retry \]". The URL is rolled back to the previous filter state. |
| Load-more fetch fails | Client-side fetch on "Load more" errors | Existing cards stay, button switches to "Try again" with a one-off retry. |
| Stats fetch fails | Stats query errors (independent of list) | The three stats cards collapse to a single small "Couldn't load stats." line. Does not block the ticket list. |
| Session expired mid-interaction | Any API call returns 401 | Same handling as everywhere else: `@supabase/ssr` middleware refreshes the token; on refresh failure, redirect to `/login?redirect=/app/tickets`. |

---

## Component Breakdown

```
<DashboardPage>                          // route component at /app/tickets
├── <AppHeader>                          // shared across /app/* except the workspace
│   ├── <AppLogo>
│   └── <UserMenu>
├── <StatsRow>                           // v2 — returns null until feature flag flips
│   ├── <StatCard> "Completed"
│   ├── <StatCard> "Last solved"
│   └── <StatCard> "Languages"
├── <ListToolbar>                        // sort dropdown + filter rail
│   ├── <SortDropdown>
│   └── <FilterRail>                     // MVP: single Hide-completed toggle
│       ├── <HideCompletedToggle>        // MVP
│       ├── <DifficultyDropdown>         // v2
│       ├── <TypeDropdown>               // v2
│       ├── <SurfaceDropdown>            // v2
│       ├── <LanguageDropdown>           // v2
│       └── <ClearAllButton>             // v2
├── <TicketList>
│   └── <TicketCard> (×N)                // shared with /tickets and the landing page
└── <LoadMoreButton>
```

`<TicketCard>` is the same component as the one referenced in [page-landing.md](page-landing.md). Same props, same rendering, conditional `✓` on completion. One source of truth for the card so the landing-page sample stays honest to the dashboard reality.

---

## State Management

All filter, sort, and pagination state lives in the URL. No global store. No Zustand. Page state is:

| State | Lives in | Persisted? |
|---|---|---|
| Filter values (difficulty, type, surface, language) | URL search params | URL — survives refresh, shareable |
| `hide_completed` boolean | URL search param | URL |
| Sort value | URL search param | URL |
| Pagination cursor | URL search param (`?cursor=…`) | URL |
| Ticket list (rendered cards) | Server component data on first render → `useState` on subsequent client fetches | No — re-fetched on filter change |
| User stats | Server component data | No |
| Loading flag (client-fetch in flight) | `useState` in `<TicketList>` | No |

When the user changes a filter, the page does a soft URL update (Next.js `router.replace`) and fires a client fetch with the new query string. No full page reload. The cursor is reset on any filter or sort change — pagination starts from the top of the filtered set.

### Stats Refresh Cadence

The stats row is read once during the server render for a given request — Next.js's request-level cache keeps a single fetch from running twice in one render pass. After that initial paint, the stats can go stale if the user completes a ticket in another tab, on another device, or via the workspace's submit success.

Refresh triggers, in priority order:

| Trigger | Mechanism | Throttle |
|---|---|---|
| Navigation back to `/app/tickets` from the workspace after a passing submit | The workspace's "back" navigation calls `router.refresh()` on departure, which re-runs the server component on arrival | None — this is the most important case to keep fresh |
| Browser back/forward navigation | Next.js App Router re-renders the server component naturally | None |
| Tab regains focus after being hidden | `document.visibilitychange` listener fires `router.refresh()` when the tab becomes visible | Once per 30 seconds — don't refresh on every alt-tab |
| Explicit page reload (F5 / Cmd-R) | Standard browser behavior | None |
| Background polling | **Not used** — wasteful, no good reason to pay the cost |
| Supabase Realtime subscription | **Not used in v2 first cut** — overkill for this surface, revisit if multi-device users complain |

The 30-second visibility throttle is implemented as a `useRef` holding the last refresh timestamp. When the tab regains focus, the handler checks `Date.now() - lastRefresh > 30_000` before calling `router.refresh()`.

```javascript
// Inside <DashboardPage> client island
useEffect(() => {
  const lastRefresh = { current: Date.now() };
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastRefresh.current < 30_000) return;
    lastRefresh.current = Date.now();
    router.refresh();
  };
  document.addEventListener('visibilitychange', onVisible);
  return () => document.removeEventListener('visibilitychange', onVisible);
}, [router]);
```

`router.refresh()` is cheap: it re-runs the server component on the existing route without unmounting the client tree, so filter state, scroll position, and pagination all survive. Only the stats numbers and the completion `✓` indicators on the visible cards change.

The same hook is the right place for any future "live" indicators (e.g. a small "Stats updated" pulse animation) — none of that is built in v2 first cut.

---

## Initial Load Sequence

```
User navigates to /app/tickets
       │
       ▼
Next.js middleware verifies Supabase session
   ├─ no session → /login?redirect=/app/tickets
   └─ valid session → continue
       │
       ▼
Server component runs:
  ├─ Read filter + sort + cursor from URL
  ├─ Fetch stats:
  │     SELECT completed_count, last_solved, languages_touched
  │     WHERE user_id = <sub>
  └─ Fetch first page of tickets with active filters:
        SELECT … FROM tickets
        LEFT JOIN completed_tickets ct ON ct.ticket_id = tickets.id AND ct.user_id = <sub>
        WHERE <filter clauses>
        ORDER BY <sort>
        LIMIT 20
       │
       ▼
Page renders server-side with real data — no skeleton on first paint
       │
       ▼
Client mounts:
  ├─ Hydrate
  └─ Wire up filter change handlers, sort handlers, load-more
       │
       ▼
Interactive
```

The `LEFT JOIN` on `completed_tickets` is how the `✓` indicator gets onto each card without a second query.

---

## Mobile Behavior

The dashboard is **fully mobile-responsive**. Unlike the workspace, this page is mobile-friendly end-to-end — a user can browse and filter from a phone.

| Viewport | Layout shifts |
|---|---|
| ≥ 1024px | The layout above. Three stats cards side-by-side. Filter rail in one horizontal row. |
| 640–1023px | Stats cards still side-by-side but narrower. Filter rail wraps to two rows if needed. |
| < 640px | Stats cards stack vertically. Filter rail collapses to a single `[ Filters (3) ▾ ]` button (count shows active filters) that opens a bottom-sheet drawer with all filter controls. Sort stays inline next to it. Ticket cards stretch full-width. |

The `<TicketCard>` is the same component at every viewport — only its container changes.

---

## SEO and Indexing

The dashboard is auth-gated, so it can't be crawled regardless. Still emit `noindex,nofollow` defensively so a misconfigured proxy can't accidentally expose it.

---

## Public `/tickets` Variant

`/tickets` is the public ticket browser. It is **not** a separate page — it is the same `<DashboardPage>` route component rendered with a `mode="public"` prop.

| Element | `/app/tickets` (authenticated) | `/tickets` (public) |
|---|---|---|
| App header | Logo + username + menu | Landing-style nav: Logo + `Log in` + `Sign up` |
| Stats row | Visible (v2) | Hidden |
| Filter rail | Visible | Visible (same v1/v2 progression) |
| Completion `✓` on cards | Visible when applicable | Hidden — anonymous user has no completion state |
| Card click destination | `/app/tickets/<slug>` | `/login?redirect=/app/tickets/<slug>` |
| Pagination + sort | Same | Same |

The public variant is what visitors from the landing page see when they click "Browse tickets." It's the lowest-friction step on the conversion funnel.

---

## MVP vs v2

Concrete cuts so the build queue is unambiguous:

### Ships in MVP
- Page route `/app/tickets` + `/tickets` (public variant)
- `<AppHeader>` with logo + username + Sign out
- `<TicketList>` with `<TicketCard>` (no `✓` indicator on `/tickets`)
- `<HideCompletedToggle>` — the only filter
- `<SortDropdown>` with the four options above
- "Load more" pagination
- URL-driven state for `hide_completed`, `sort`, `cursor`
- Empty + loading + error states (all of them)

### Deferred to v2
- `<StatsRow>` and all three stat cards
- `<DifficultyDropdown>`, `<TypeDropdown>`, `<SurfaceDropdown>`, `<LanguageDropdown>`, `<ClearAllButton>`
- The mobile filter bottom-sheet (MVP gets the single toggle inline at any viewport)
- "Recommended" sort's user-language ranking (MVP "Recommended" defaults to newest-first, with the smarter ranking landing when stats land)

The component tree above is built once. Each v2 component is dropped in when v2 begins; nothing about the MVP code prevents that.

---

## Key Rules

- The dashboard is one page rendered in two modes. `/app/tickets` and `/tickets` share the component tree.
- `<TicketCard>` is one component shared across the dashboard, the public browser, and the landing-page sample. Do not fork it.
- All filter, sort, and pagination state lives in the URL. Deep-linking a filtered view should always work.
- The stats query and the ticket-list query are separate so a stats failure doesn't blank the list (and vice versa).
- Cards click as a single target, not just the arrow icon.
- No filters past "Hide completed" in v1, no stats in v1. v2 wires both in without restructuring.

---

## Open Questions

None currently. Revisit during implementation if specifics surface that this doc didn't anticipate.
