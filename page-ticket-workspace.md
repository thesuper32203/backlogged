# backlogged — Ticket Workspace Page

## Overview

The ticket workspace is the page where a user actually solves a ticket. It is the most important screen in the product — everything else is navigation toward it or summary of it. The page renders at `/app/tickets/[slug]` (auth-gated, per [arch-auth.md](arch-auth.md)) and combines four panels: the ticket description, a tabbed code editor, a live preview, and (after submit) a results panel.

This doc covers v1, which means **frontend tickets only** per [mvp-scope.md](mvp-scope.md). Backend and full-stack variants are sketched in the "v2 Variants" section so the component shape doesn't have to be redesigned later. The execution and grading machinery itself lives in [frontend-execution.md](frontend-execution.md); the file-delivery layer lives in [file-routing.md](file-routing.md). This doc focuses on **what the user sees and does** on the page.

---

## Layout

Desktop, three-column with a collapsible bottom drawer for results:

```
┌──────────────────────────────────────────────────────────────────────────────────────┐
│  ←  TICK-107  ·  Fix the broken Submit button on the settings page    [ Submit ▶ ]  │  header
├──────────────────┬───────────────────────────────────────────┬────────────────────────┤
│                  │ ┌──────────────────────────────────────┐  │                        │
│  TICKET          │ │ SettingsPage.jsx ▎ Settings.css ▎    │  │   LIVE PREVIEW         │
│                  │ │ Button.jsx 🔒    ▎ Button.css 🔒     │  │  (Sandpack iframe)     │
│  Difficulty: ●●○ │ ├──────────────────────────────────────┤  │                        │
│  Type: frontend  │ │                                      │  │                        │
│                  │ │   CodeMirror                         │  │                        │
│  Description     │ │   editor                             │  │                        │
│  …               │ │   (active file)                      │  │                        │
│                  │ │                                      │  │                        │
│  Acceptance      │ │                                      │  │                        │
│  criteria        │ │                                      │  │                        │
│  …               │ │                                      │  │                        │
│                  │ │                                      │  │                        │
│  Relevant files  │ │                                      │  │                        │
│  · SettingsPage  │ │                                      │  │                        │
│  · Settings.css  │ │                                      │  │                        │
│  · Button.jsx 🔒 │ │                                      │  │                        │
│  · Button.css 🔒 │ │                                      │  │                        │
│                  │ │                                      │  │                        │
│  [ Reset files ] │ │                                      │  │                        │
├──────────────────┴──┴──────────────────────────────────────┴──┴────────────────────────┤
│  RESULTS  (collapsed by default; expands after first submit)                   ⌃      │
└──────────────────────────────────────────────────────────────────────────────────────┘
```

Approximate widths: ticket panel 280px, editor flex-grow, preview 38% of the remaining area. The editor and preview share the middle row. The results drawer slides up from the bottom and overlays the editor + preview bottom edge, never the ticket panel.

**Difficulty indicator** — rendered as three dots inside `<DifficultyDots>` in the ticket panel:

| `difficulty` value | Pattern |
|---|---|
| `easy` | `●○○` |
| `medium` | `●●○` |
| `hard` | `●●●` |

Filled dots use the primary accent color; empty dots use the muted-foreground color. The same component is reused on ticket cards in `/tickets` and `/app/tickets`.

The header is a single thin bar — back arrow, ticket ID + title, and the **Submit** button on the right. No global navigation bar visible inside the workspace (less chrome, fewer distractions). A small `<` back arrow returns the user to `/app/tickets`.

---

## Component Breakdown

```
<WorkspacePage>                          // route component at /app/tickets/[slug]
├── <WorkspaceHeader>                    // back arrow, title, Submit button, completion badge
├── <WorkspaceShell>                     // 3-column grid layout
│   ├── <TicketPanel>                    // left column: description, criteria, file list
│   │   ├── <DifficultyDots>
│   │   ├── <TicketDescription>
│   │   ├── <AcceptanceCriteria>
│   │   ├── <RelevantFilesList>
│   │   └── <ResetFilesButton>
│   ├── <EditorPanel>                    // center column: tab bar + CodeMirror
│   │   ├── <FileTabBar>
│   │   │   └── <FileTab> (×N)           // shows 🔒 if read-only
│   │   └── <SandpackCodeEditor>         // CodeMirror, single active file
│   └── <PreviewPanel>                   // right column
│       └── <SandpackPreview>            // iframe, live HMR while typing
└── <ResultsDrawer>                      // bottom; collapsed until first submit
    ├── <ResultsSummary>                 // X of Y checks passed, completion badge
    └── <ScenarioResult> (×N)
        └── <CheckRow> (×M)              // ✅/❌ + label
```

Responsibilities by component:

| Component | Owns |
|---|---|
| `WorkspacePage` | Data fetching for the ticket, top-level submission state machine, error boundaries. |
| `WorkspaceHeader` | Submit button state (`idle / submitting / grading / done`), back navigation, "Completed" badge if `completed_tickets` row exists. |
| `TicketPanel` | Renders read-only ticket metadata. Owns no editor state. |
| `ResetFilesButton` | Restores all editable files to their server-snapshot contents. Confirmation modal. |
| `EditorPanel` | Active-file selection. Wraps Sandpack's `<SandpackCodeEditor>` to render whichever file is active. |
| `FileTab` | Click → activate file. Renders lock icon if `editable: false`. Renders a small dot if the file has unsaved edits since last open. |
| `PreviewPanel` | Pure render of `<SandpackPreview>` — Sandpack handles bundling and refresh. |
| `ResultsDrawer` | Receives the latest submission result via props, renders the per-scenario / per-check breakdown. Collapsed by default; opens automatically when a submit completes. |
| `ScenarioResult` | One row per scenario. Title + aggregate pass/fail. Expandable to show the contained checks. |
| `CheckRow` | One row per check. Renders the `label` field from the check config (per [frontend-execution.md](frontend-execution.md)), the pass/fail icon, and `reason` text on failure. |

Sandpack is configured through a single `<SandpackProvider>` that wraps `WorkspaceShell`. `SandpackProvider` owns the canonical file state. The custom `<FileTabBar>` reads the file list from Sandpack via its hooks (`useSandpack()`) instead of maintaining a parallel copy.

---

## State Management

Boundaries are deliberate. No global store. No Redux. No Zustand.

| State | Lives in | Persisted? |
|---|---|---|
| Ticket metadata (title, description, criteria, type) | Next.js server component (fetched on route load) → passed to client as props | No (re-fetched on navigation) |
| File map (path → content, editable) | Sandpack provider (file content) + props (editable flags) | Yes — debounced autosave to `localStorage`, see below |
| Active file tab | `useState` in `EditorPanel` | URL hash (`#file=src/pages/Settings/SettingsPage.jsx`) so a reload keeps the tab |
| Submission state machine | `useReducer` in `WorkspacePage` (`idle / submitting / grading / done / error`) | No — resets on navigation |
| Latest grading results | `useState` in `WorkspacePage` | No — server-side `submissions` table is the audit record |
| Completed status for this user × ticket | Fetched on route load alongside the ticket | No client cache; truth lives in `completed_tickets` |

### Autosave

Editor content is autosaved to `localStorage`, **not** to the server. Server-side autosave was considered and rejected for MVP — it would mean a new API endpoint, a `drafts` table, and per-keystroke network traffic. None of that is justified before we know whether users finish tickets in one sitting.

```
localStorage key: backlogged:draft:<user_id>:<ticket_id>
value: {
  "files":     { "<file_path>": "<content>", ... },   // editable files only
  "updatedAt": 1716854400000                          // ms since epoch, last keystroke
}
```

- Debounced 1000ms after the last keystroke. `updatedAt` is bumped on every write.
- On `WorkspacePage` mount: check if a draft exists for this user × ticket.
  - If `updatedAt` is **older than 7 days**, delete the draft and use the server snapshot.
  - Otherwise, restore editable file contents from the draft.
- On successful submit (all checks pass), clear the draft so the next visit starts clean.
- "Reset files" clears the draft and reloads from server snapshot.
- A lightweight sweep on app startup walks `backlogged:draft:*` keys and removes any with `updatedAt` older than 7 days, even for tickets the user isn't actively viewing. Keeps `localStorage` from growing unboundedly across the user's catalog.

Read-only files are never persisted to `localStorage`. They are re-fetched fresh each load.

---

## Initial Load Sequence

```
User clicks a card on /app/tickets
       │
       ▼
Next.js navigates to /app/tickets/[slug]
       │
       ▼
Server component runs:
  ├─ Verify Supabase session (middleware already did this)
  ├─ Fetch ticket metadata + completion status:
  │     GET /api/tickets/:slug          → ticket row, no file contents
  │     GET /api/me/completion/:id    → boolean + completed_at
  └─ Render shell HTML with metadata; editor + preview render lazily client-side
       │
       ▼
Client mounts:
  ├─ Fetch file map:
  │     GET /api/tickets/:slug/files    → editable + read-only files
  ├─ Check localStorage for an existing draft for this (user, ticket)
  ├─ If draft exists, overlay draft contents onto editable files
  ├─ Initialize SandpackProvider with the merged file map
  └─ Open the first editable file by default (or the URL-hash file if present)
       │
       ▼
Page is interactive
```

### Loading states

- **Server-render phase (sub-second)** — the page shell renders with the ticket panel populated. Editor and preview show skeleton placeholders.
- **File fetch in flight (~100–500ms)** — skeleton remains. Submit button disabled.
- **Sandpack bundling (~1–3s first time, cached after)** — preview shows Sandpack's own "Loading…" indicator. Editor is already interactive.
- **Failure modes** — see Error States.

If the file fetch takes longer than 4 seconds, surface a "Still loading — large codebase" hint under the skeleton so the user knows the app isn't stuck.

---

## Editable vs Read-only UX

Read-only files follow the lock-indicator pattern from [file-routing.md](file-routing.md), implemented consistently across three surfaces:

| Surface | Treatment |
|---|---|
| `RelevantFilesList` (ticket panel) | Shows `🔒` suffix and a "Read-only" tooltip on hover. |
| `FileTab` | Shows `🔒` icon to the right of the filename. Tab is still clickable to open the file. |
| `SandpackCodeEditor` | `readOnly: true` is set when the active file is locked. CodeMirror gutter shows the lock cursor; typing produces no effect. A subtle banner above the editor reads "This file is read-only for context. Editable: \[list of editable file names]." |

The user can't accidentally believe they edited a locked file. They can't even hold focus and type — keystrokes are swallowed.

On submit, only editable file paths are sent. The grader independently re-validates this on the server (per [file-routing.md](file-routing.md)) — the client cannot bypass the check by sending a locked-file path with a payload.

---

## Submit Flow UX

The user triggers a submission either by clicking **Submit** in the header or by pressing the keyboard shortcut — **`Cmd+Enter`** on macOS, **`Ctrl+Enter`** on Windows/Linux. The shortcut is registered globally on the workspace page (not scoped to the editor) so it fires regardless of which panel is focused, and is a no-op when the button is in any disabled state (`submitting`, `grading`, `rate-limited`). The button label includes a small hint chip showing the shortcut so it's discoverable without docs.

The button states are:

| State | Label | Disabled? | Visual |
|---|---|---|---|
| idle | "Submit" | No | Primary color |
| submitting | "Submitting…" | Yes | Spinner, dimmed |
| grading | "Running checks…" | Yes | Animated dots |
| done (passed) | "Submit again" | No | Primary color; completion badge appears next to it |
| done (failed) | "Submit again" | No | Primary color |
| error | "Retry" | No | Warning color |
| rate-limited | "Slow down" | Yes for 60s | Disabled with countdown |

The flow:

```
Click Submit
   │
   ▼
1. Collect editable-file contents from Sandpack
2. POST /api/tickets/:slug/submit  body: { files }
   │
   ▼
3. Server validates editable-only (per file-routing.md)
4. Server runs scenarios under Playwright headless (per frontend-execution.md)
5. Server writes submissions row
6. If passed → upserts completed_tickets
   │
   ▼
7. Response returns full per-check results
   │
   ▼
8. ResultsDrawer expands automatically
   - All scenarios collapsed, with aggregate pass/fail at the top
   - Failed scenarios pre-expanded; passed scenarios stay collapsed
9. If passed AND it's the user's first pass → "Completed" badge animates into the header
10. Draft is cleared from localStorage
```

The submit request is not optimistic — nothing in the UI changes until the server responds. The grader is fast enough (target: <8s end-to-end) that loading is honest.

### Results panel rendering rules

- One row per scenario; expandable to show the contained checks.
- Each check displays the `label` from `scenario_checks`, the pass/fail icon, and the `reason` string on failure (e.g. `#error is visible but should be hidden`).
- **Hidden checks** are never shown in v1 — MVP only has frontend tickets, and frontend checks are scenario-based, not stdin/stdout-based, so hidden checks don't apply. The hidden mechanic only matters once backend tickets ship (see [backend-execution.md](backend-execution.md) for the rule that hidden expected output never leaves the server).
- "Show only failing" toggle defaults to ON when the result has any failures, OFF when fully passing.
- Per-scenario timing (ms) and a "View raw" button live behind a small "Details" disclosure — diagnostic surface, not the primary read.

---

## v2 Variants — Backend and Full-Stack

Not built in MVP. Sketched here so the page architecture can absorb them without redesign.

| Variant | Right panel becomes | Test config rendered as | Notes |
|---|---|---|---|
| Frontend (v1) | `<SandpackPreview>` (live iframe) | Scenarios + checks | The doc above. |
| Backend (v2) | `<TerminalPane>` showing stdin / stdout / stderr from the latest Judge0 run | Test case grid (input → expected vs. actual) | No live preview — backend code can only be run via submit. Per [backend-execution.md](backend-execution.md), Judge0 is the engine. |
| Full-stack (v2) | Tabbed: Backend terminal / Frontend preview | Two-phase results: backend phase must pass before frontend phase renders | Submit response shape: `{ phase, complete, backend, frontend }` per [backend-execution.md](backend-execution.md). |

The component tree absorbs this cleanly: replace `<PreviewPanel>`'s contents with a type-aware switch (`type === 'frontend' ? <SandpackPreview /> : <TerminalPane />`) and add a tabbed shell for full-stack. The header, ticket panel, editor panel, submit machinery, and results drawer are all reusable as-is.

---

## Mobile Behavior

The workspace is **desktop-only**. A CodeMirror editor next to a Sandpack iframe inside a results drawer is not a useful experience on a phone — every panel would be unreadably small or scrolled-off-screen, and CodeMirror's text selection breaks down on touch.

When a request arrives at `/app/tickets/[slug]` from a viewport narrower than 1024px:

```
┌──────────────────────────────┐
│        backlogged            │
│                              │
│  This page is built for      │
│  desktop. Open backlogged    │
│  on a computer to start      │
│  this ticket.                │
│                              │
│  [ Back to ticket list ]     │
│                              │
└──────────────────────────────┘
```

The check is responsive (re-evaluated on window resize), not a one-time user-agent sniff — a user resizing their browser narrower than 1024px sees the same screen. The marketing page (`/`) and ticket browser (`/tickets`, `/app/tickets`) remain mobile-responsive; only the workspace itself is gated.

---

## Error States

| Error | Trigger | UX |
|---|---|---|
| Ticket not found | `GET /api/tickets/:slug` returns 404 | Full-page error: "Ticket not found." Back-to-catalog link. |
| Files not authorized | `GET /api/tickets/:slug/files` returns 403 | Should not happen if middleware works. Treat as a session bug: clear the local Supabase session and redirect to `/login`. |
| File fetch network failure | Network error or 5xx on the files endpoint | Inline error in place of the editor panel: "Couldn't load files. [Retry]". Ticket panel still renders. |
| Sandpack bundler error | Sandpack reports a build failure (typo in user code, missing import, etc.) | Render Sandpack's own error overlay inside the preview panel. This is *expected* — it's part of the feedback loop while editing. Do not surface this as a global error. |
| Submit rate-limit (429) | Per-user submit cap exceeded (per [arch-auth.md](arch-auth.md): 10/hour per ticket, 60/hour global) | Submit button switches to "Slow down" with a countdown derived from the `Retry-After` header. Toast: "You can submit again in Xm Ys." |
| Submit 5xx | API or grader fault | ResultsDrawer opens with a single banner row: "Grading failed — server error. Try again." No partial check rendering. The submission is **not** recorded as an attempt in this case. |
| Grader timeout | Server-side Playwright run exceeds budget (e.g. infinite loop in user code) | API returns a structured `{ status: "timeout", scenario: "<name>" }` per scenario. ResultsDrawer renders the timed-out scenario as a failure with reason "Your code took too long to settle — check for infinite loops." Other scenarios run normally. |
| Lost connection mid-submit | Fetch promise rejects (offline, dropped) | Submit button returns to `error` state, toast: "Connection lost. Try again." Editor state is preserved. |
| Stale session (JWT expired between page load and submit) | API returns 401 | `@supabase/ssr` middleware refreshes the token on the next request automatically. If refresh fails, redirect to `/login?redirect=<current-path>`. |
| Draft restore conflict | `localStorage` draft exists but the server file snapshot has changed (rare — only if the pipeline updates a ticket) | Show a small banner above the editor: "This ticket was updated. \[Use your saved draft] / \[Reset to current version]". User chooses. |

---

## Key Rules

- The workspace is the only place in the product where a user can write code. Submit and Reset are the only two actions that hit the server with code payloads.
- Sandpack is the runtime for the in-browser preview; the **grader** that decides pass/fail is server-side Playwright headless. Never trust the in-browser preview as evidence of correctness.
- Read-only files are present for context only. Their content is delivered to the client for display, ignored on submission, and never persisted to `localStorage`.
- Autosave is `localStorage`-only in v1. The server has no concept of drafts.
- The page renders the same component tree for all three ticket types; the right-hand panel and the test-config renderer are the only type-aware pieces.
- The workspace is desktop-only. Marketing and ticket browsing are mobile-responsive.

---

## Open Questions

None currently. Revisit during implementation if specifics surface that this doc didn't anticipate.
