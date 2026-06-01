# backlogged — In-Browser Editor & Run Loop

## Overview

This doc covers the client side of solving a challenge: loading the visible files into
the editor, the iterative "run my tests" loop, and rendering grade results. The file/
submission contract lives in [file-routing.md](file-routing.md); the execution engine
lives in [backend-execution.md](backend-execution.md) (the Docker grader).

> **No Sandpack, no in-browser bundling, no client-side grading.** The browser is an
> editor only. Correctness is always decided by the grader running the repo's real test
> suite in Docker. The retired Sandpack + Playwright + scenario model is gone.

The model is:

1. The workspace loads each `visible_file` at its **broken-snapshot** contents from the
   grader (`GET /api/challenges/:id/files/:path`).
2. The user edits the files in **CodeMirror** tabs.
3. **Run** posts the edited files to `POST /api/challenges/:id/run` — the grader runs the
   real tests in Docker and returns per-proof-test pass/fail. Nothing is recorded.
4. **Submit** posts to `POST /api/challenges/:id/submit` — same grade, but it records a
   `submissions` row and, on a pass, returns the maintainer `reference_diff`.

---

## Loading Files Into the Editor

```js
// visible_files comes from the challenge row; seed each from the broken snapshot.
async function loadVisibleFile(graderUrl, challengeId, path) {
  const res = await fetch(
    `${graderUrl}/api/challenges/${challengeId}/files/${encodeURIComponent(path)}`,
  );
  if (!res.ok) throw new Error(`could not load ${path}`);
  return res.text(); // raw file contents at broken_sha
}
```

Every visible file is editable. There are no read-only/context files in the editor —
the maintainer's fix only touched the visible files, and the grader supplies the test
files itself.

---

## Editor (CodeMirror)

```js
const langByExt = {
  '.js': 'javascript', '.jsx': 'javascript',
  '.ts': 'typescript', '.tsx': 'typescript',
  '.json': 'json', '.css': 'css', '.html': 'html',
};
```

CodeMirror renders one tab per visible file, line numbers on, with the language extension
chosen by file extension. JS/TS is the only target surface (the pipeline only mines JS/TS
repos), so the language set is small.

---

## Run vs Submit

| Action | Endpoint | Records a submission? | Reveals reference diff? |
|---|---|---|---|
| **Run** (iterate) | `POST /api/challenges/:id/run` | No | No |
| **Submit** (final) | `POST /api/challenges/:id/submit` | Yes (`submissions` row) | Yes, on a pass |

Both send the same body — the full contents of every visible file:

```json
{ "files": { "src/lib/isLength.js": "<full edited file contents>" } }
```

Both require the user's Better Auth session as a bearer token. Use Run freely while
iterating; Submit when the user believes they're done.

---

## Grade Result Shape

The grader returns (see `GradeResult` in [backend-execution.md](backend-execution.md)):

```json
{
  "outcome": "passed",                 // "passed" | "failed" | "error"
  "proofTests": [
    { "title": "isLength rejects strings over max", "passed": true }
  ],
  "newFailures": [],                   // tests the edit broke that aren't proof tests
  "durationMs": 4213,
  "log": "…last lines of container output…",
  "referenceDiff": "<maintainer diff>" // only present from /submit on a pass; else null
}
```

Rendering rules:

- One row per **proof test** (`proofTests[]`), with a ✅/❌ from `passed`. These are the
  tests that must flip RED→GREEN; all must pass.
- A separate **"new failures"** section lists `newFailures[]` — tests the user's edit
  broke that aren't part of the proof set. A submission only passes when every proof test
  passes **and** `newFailures` is empty.
- `outcome: "error"` means the report was unparseable (suite/compile error or timeout) —
  show the `log` tail rather than a per-test breakdown.
- On a passing `/submit`, render `referenceDiff` as the "maintainer's fix" reveal.

---

## Grading Flow (client view)

```
User clicks Run
   │
   ├─ Collect every visible file's current contents from CodeMirror
   ├─ POST /api/challenges/:id/run  { files }   (Bearer session)
   ▼
Grader builds/reuses (repo, lockfile-hash) image, overlays user files + fixed tests,
runs the real test suite once in Docker, returns proofTests + newFailures
   │
   ▼
Render per-proof-test pass/fail (+ new failures). Nothing recorded.

User clicks Submit
   │
   ├─ Same grade, but POST …/submit
   ▼
Grader records a submissions row; on pass returns referenceDiff
   │
   ▼
Render results + (on pass) the maintainer reference diff.
```

---

## Key Rules

- The browser is an editor. The **grader** decides pass/fail by running the repo's real
  tests in Docker — never trust anything client-side as evidence of correctness.
- A challenge passes only when **all** `proof_tests` pass and the edit introduces **no
  new failures**.
- The reference diff is only shown after a passing `/submit`. It is never available from
  `/run`.
- Only the visible files are editable; they are seeded from the broken snapshot. The
  grader overlays the fixed test files itself.
