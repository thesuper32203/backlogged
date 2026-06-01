# backlogged — Challenge Workspace Page

## Overview

The challenge workspace is where a user solves a challenge. It renders at
`/challenges/[id]` (auth-gated, per [arch-auth.md](arch-auth.md)) and combines three
panels: the issue/description panel, a tabbed **CodeMirror** editor for the visible
files, and a results panel that shows per-proof-test pass/fail (and, on a pass, the
maintainer reference diff).

The execution engine lives in [backend-execution.md](backend-execution.md) (the Docker
grader); the file/submission contract lives in [file-routing.md](file-routing.md); the
client run loop lives in [frontend-execution.md](frontend-execution.md). This doc focuses
on **what the user sees and does**.

> No Sandpack preview pane. There is no live in-browser render — challenges are graded by
> running real tests in Docker. The right-hand panel is the **results** panel, not a
> preview.

---

## Layout

Desktop, three regions with a collapsible bottom drawer for results:

```
┌──────────────────────────────────────────────────────────────────────────────┐
│  ←  iamkun/dayjs · fix: handle DST boundary in add()   [ Run ]  [ Submit ▶ ]  │ header
├──────────────────┬───────────────────────────────────────────────────────────┤
│  CHALLENGE       │ ┌────────────────────────────────────────────────────────┐ │
│                  │ │ index.js                                               │ │
│  Difficulty: ●●○ │ ├────────────────────────────────────────────────────────┤ │
│  Repo: iamkun/   │ │                                                        │ │
│   dayjs (MIT)    │ │   CodeMirror editor (active visible file)              │ │
│                  │ │                                                        │ │
│  Issue           │ │                                                        │ │
│  …issue_title /  │ │                                                        │ │
│   issue_body…    │ │                                                        │ │
│                  │ │                                                        │ │
│  Visible files   │ │                                                        │ │
│  · src/index.js  │ │                                                        │ │
│                  │ │                                                        │ │
│  [ Reset files ] │ │                                                        │ │
├──────────────────┴───────────────────────────────────────────────────────────┤
│  RESULTS  (proof tests · new failures · reference diff on pass)          ⌃    │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Difficulty indicator** — three dots from `challenges.difficulty`:

| Value | Pattern |
|---|---|
| `easy` | `●○○` |
| `medium` | `●●○` |
| `hard` | `●●●` |

The header is a single thin bar — back arrow, repo + issue title, and **Run** / **Submit**
buttons. The same `<DifficultyDots>` component is reused on challenge cards.

---

## Component Breakdown

```
<WorkspacePage>                        // route component at /challenges/[id]
├── <WorkspaceHeader>                  // back, title, Run + Submit, completion badge
├── <WorkspaceShell>
│   ├── <ChallengePanel>               // issue_title / issue_body, difficulty, repo, visible-file list
│   │   ├── <DifficultyDots>
│   │   ├── <IssueDescription>
│   │   ├── <VisibleFilesList>
│   │   └── <ResetFilesButton>
│   ├── <EditorPanel>                  // tab bar + CodeMirror (one tab per visible file)
│   │   ├── <FileTabBar> └── <FileTab> (×N)
│   │   └── <CodeMirrorEditor>
│   └── <ResultsPanel>                 // proof tests, new failures, reference diff
└── <ResultsDrawer>                    // collapsed until first Run/Submit
    ├── <ResultsSummary>               // X of Y proof tests passed; outcome badge
    ├── <ProofTestRow> (×N)            // ✅/❌ + test title
    ├── <NewFailuresSection>           // tests the edit broke (not proof tests)
    └── <ReferenceDiffView>            // shown only on a passing submit
```

| Component | Owns |
|---|---|
| `WorkspacePage` | Fetch the challenge row, run/submit state machine, error boundaries. |
| `WorkspaceHeader` | Run + Submit button states; back nav; "Completed" badge if a passing `submissions` row exists. |
| `ChallengePanel` | Read-only challenge metadata (`issue_title`, `issue_body`, `difficulty`, repo). |
| `ResetFilesButton` | Re-seed each visible file from the broken snapshot via the grader. |
| `EditorPanel` | Active-file selection; CodeMirror per visible file. |
| `ResultsDrawer` | Renders the latest `GradeResult`. Collapsed by default; opens on Run/Submit completion. |
| `ProofTestRow` | One row per `proofTests[]` entry: title + ✅/❌. |
| `NewFailuresSection` | Lists `newFailures[]` — tests the edit broke. |
| `ReferenceDiffView` | Renders `referenceDiff` (only present on a passing `/submit`). |

---

## State Management

No global store. Boundaries:

| State | Lives in | Persisted? |
|---|---|---|
| Challenge metadata (`issue_title`, `issue_body`, difficulty, repo) | Server component → props | No (re-fetched on navigation) |
| Visible-file contents | CodeMirror state (seeded from the grader) | Debounced autosave to `localStorage` (below) |
| Active file tab | `useState` in `EditorPanel` | URL hash (`#file=src/index.js`) |
| Run/Submit state machine | `useReducer` in `WorkspacePage` (`idle / running / submitting / done / error`) | No |
| Latest `GradeResult` | `useState` in `WorkspacePage` | No — `submissions` is the audit record |
| Completed status (user × challenge) | Derived from a passing `submissions` row on load | No client cache |

### Autosave

Editor content autosaves to `localStorage`, not the server:

```
key:   backlogged:draft:<user_id>:<challenge_id>
value: { "files": { "<path>": "<contents>" }, "updatedAt": <ms> }
```

- Debounced 1000ms after the last keystroke.
- On mount, restore the draft unless `updatedAt` is older than 7 days (then re-seed from
  the broken snapshot).
- Cleared on a passing submit and by "Reset files." A startup sweep prunes drafts older
  than 7 days.

---

## Initial Load Sequence

```
User clicks a card on /challenges
   │
   ▼
Next.js navigates to /challenges/[id]
   │
Server component:
  ├─ Verify Better Auth session (middleware already did)
  └─ Fetch the challenge row (issue, difficulty, repo, visible_files) — NO file contents
   │
Client mounts:
  ├─ For each visible file: GET {GRADER_URL}/api/challenges/:id/files/:path  (broken snapshot)
  ├─ Overlay any localStorage draft
  ├─ Initialize CodeMirror with the merged file map
  └─ Open the first visible file (or the URL-hash file)
   │
Page is interactive.
```

If the file fetch exceeds ~4s, show a "Still loading" hint under the editor skeleton.

---

## Run / Submit UX

| Action | Button | Records? | On success |
|---|---|---|---|
| **Run** | header "Run" | No | Renders per-proof-test results in the drawer. |
| **Submit** | header "Submit" | Writes a `submissions` row | On pass: reveals the reference diff + shows the completion badge. |

`Cmd/Ctrl+Enter` triggers **Submit**; it's a no-op while a request is in flight.

Button states (Submit): `idle → submitting → done (passed/failed) → idle`; `error` shows
"Retry"; a 429 shows "Slow down" with a countdown.

```
Click Run / Submit
   │
   ├─ Collect every visible file's contents from CodeMirror
   ├─ POST {GRADER_URL}/api/challenges/:id/{run|submit}  { files }  (Bearer session)
   ▼
Grader builds/reuses (repo, lockfile-hash) image, overlays user files + fixed tests,
runs the real test suite in Docker, returns the GradeResult
   │
   ▼
ResultsDrawer expands:
  - "X of Y proof tests passed" + outcome badge
  - failed proof tests pre-expanded; passed collapsed
  - any newFailures listed separately
  - on a passing submit: ReferenceDiffView renders referenceDiff
  - on outcome 'error': show the log tail instead of a per-test breakdown
```

The request is not optimistic — nothing changes until the grader responds (target <8s,
60s hard timeout).

---

## Mobile Behavior

Desktop-only. Below 1024px the workspace shows a "open backlogged on a computer" notice
with a link back to the challenge list. The check is responsive (re-evaluated on resize).
Marketing and the challenge browser remain mobile-responsive.

---

## Error States

| Error | Trigger | UX |
|---|---|---|
| Challenge not found | Challenge row 404 | Full-page "Challenge not found" + back link. |
| Visible-file load failure | Grader `/files` 5xx or network | Inline error in the editor panel with Retry; challenge panel still renders. |
| Submit/Run 5xx | Grader fault | Drawer shows a single banner; **no** `submissions` row recorded for `/run`; `/submit` records `outcome: 'error'` only if the grader graded and threw mid-write. |
| Grade timeout / unparseable | Container exceeds 60s or report unparseable | `outcome: 'error'`; render the `log` tail with "Your code may have an infinite loop or failed to compile." |
| Rate-limited (429) | Submit cap exceeded | "Slow down" with a `Retry-After` countdown. |
| Stale session | Grader 401 | Refresh the Better Auth session; on failure redirect to login. |
| Draft conflict | Challenge updated since the draft was saved | Banner: "[Use your saved draft] / [Reset to current version]". |

---

## Key Rules

- The workspace is the only place a user writes code. Run and Submit are the only actions
  that send code payloads to the grader.
- The **grader** decides pass/fail by running real tests in Docker — never trust the
  editor as evidence of correctness; there is no in-browser preview.
- A challenge passes only when all `proof_tests` pass and there are no new failures.
- The reference diff is shown only after a passing `/submit`.
- Autosave is `localStorage`-only. The server has no draft concept.
- Desktop-only workspace; marketing and browsing are mobile-responsive.

---

## Open Questions

None currently.
