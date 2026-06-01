# backlogged — Grader Service (Execution Engine)

> Formerly "Backend Execution / Judge0." **Judge0 is gone.** Every challenge — regardless
> of stack — is graded the same way: the user's edited source files are overlaid onto the
> challenge's broken snapshot and the repo's **real test suite** is run in Docker. There
> is no `frontend`/`backend`/`fullstack` distinction, no stdin/stdout or HTTP test-case
> shapes, and no mock-API contract.

## Overview

The grader (`packages/grader/`) is a **Hono HTTP service** that runs on a Docker-capable
host (not Vercel). The frontend reaches it via `NEXT_PUBLIC_GRADER_URL`. It:

- seeds the editor with the broken-snapshot contents of visible files,
- runs an iterative "run my tests" grade that records nothing,
- runs a final "submit" grade that records a `submissions` row and reveals the reference
  diff on a pass.

It reads `challenge_solutions` and writes `submissions` with the **service-role key**;
the browser only ever sees the reference diff *after* a passing submission. It verifies
the caller via their Better Auth bearer token (Supabase `auth.getUser`).

Schema for the tables referenced here lives in [file-routing.md](file-routing.md).

---

## HTTP API (`packages/grader/src/server.ts`)

```
GET  /health                              → { ok: true }

GET  /api/challenges/:id/files/:path      → broken-snapshot file contents
     (404 if :path ∉ challenge.visible_files; uses `git show <broken_sha>:<path>`)

POST /api/challenges/:id/run              → grade only, records nothing
     Authorization: Bearer <session>      body: { files: { "<path>": "<contents>" } }

POST /api/challenges/:id/submit           → grade, insert submissions, reveal diff on pass
     Authorization: Bearer <session>      body: { files: { "<path>": "<contents>" } }
```

CORS origin comes from `GRADER_CORS_ORIGIN` / `NEXT_PUBLIC_SITE_URL` (default `*`).
Port comes from `GRADER_PORT` (default `8787`).

`/submit` writes:

```js
await admin.from('submissions').insert({
  challenge_id, user_id,
  files,
  outcome,                                  // 'passed' | 'failed' | 'error'
  fixed_proof_tests: result.proofTests.filter(p => p.passed).map(p => p.title),
  failing_titles:    result.newFailures,
  duration_ms:       result.durationMs,
  runner_log_tail:   result.log.slice(-2000),
});
const referenceDiff = result.outcome === 'passed' ? await loadReferenceDiff(id) : null;
```

---

## Image Build & Cache (`packages/grader/src/ensureImage.ts`)

Built lazily on the first grade for an uncached image, keyed by **(repo,
lockfile-hash)** so `node_modules` is baked in once and per-grade overlays stay cheap:

1. `ensureClone` — reuse the validator's `.cache/repos` clone.
2. Extract the **broken snapshot** (`git archive <broken_sha>` → tar) to
   `build/repo-source/<repo-slug>/`.
3. `lockHash` — sha1 of `package-lock.json` / `yarn.lock` / `pnpm-lock.yaml` (first 12
   chars), or `nolock`. Image tag: `issuecode-<repo-slug>:<lockHash>`.
4. If the image doesn't exist, generate a Dockerfile from `repos.profile` and build it:

```dockerfile
FROM <profile.image>          # e.g. node:18
WORKDIR /work
COPY . /work/
RUN <profile.installCmd>      # npm/yarn/pnpm install
RUN <profile.buildCmd> || true   # only if the profile needs a build
```

5. Record `image_tag` + `image_built_at` on every challenge in that repo.

---

## Grading a Submission (`packages/grader/src/grade.ts`)

```
loadChallenge(id)            → challenge row joined with repos.profile
ensureImage(c)               → image tag (build once, then cached)
ensureClone(c)               → local repo clone for `git show`
buildOverlay(c, repo, files) → temp dir = user's edited files
                               + the FIXED test files (git show fix_sha:<test path>)
docker create --network=none --memory=2g --cpus=1.5  <imageTag>  bash -c <gradeScript>
docker cp <overlay>/. <container>:/work     # overlay onto the baked broken snapshot
docker start -a                              # 60s timeout
```

The grade script (single run — deps already baked) optionally rebuilds, runs the test
files once, and dumps a clean JSON report:

```sh
set +e
cd /work
<buildCmd?>
<testCmd> --reporter json > /tmp/out.json 2>/tmp/run.err   # mocha shown; jest/vitest use --json/--outputFile
echo "__EXIT__=$?"
echo "::JSON_BEGIN::"; cat /tmp/out.json; echo "::JSON_END::"
```

Then it parses the failing-title set and computes the result:

```js
const fails = failingTitles(report, reporter);            // null on parse failure → outcome 'error'
const proofTests = c.proof_tests.map(t => ({ title: t, passed: !fails.has(t) }));
const newFailures = [...fails].filter(t => !c.proof_tests.includes(t));
const outcome = proofTests.every(pt => pt.passed) && newFailures.length === 0
  ? 'passed'
  : 'failed';
```

`GradeResult = { outcome, proofTests[{title,passed}], newFailures[], durationMs, log }`.

### Why overlay the fixed test files

The proof tests were added in the maintainer's PR. The image is built from the **broken**
snapshot, which predates them — so the grader overlays the fixed test files (`git show
fix_sha:<test path>`) alongside the user's edited source. The user's edit is graded
against the same tests the maintainer's fix had to pass.

---

## Determinism & Isolation

- **No network** in the grade container (`--network=none`) — challenges whose tests need
  network/DB are filtered out upstream by the pipeline.
- Resource caps: `--memory=2g --cpus=1.5`, 60-second hard timeout (kills runaway/
  infinite-loop submissions; surfaces as `outcome: 'error'`).
- Same files → same image → same test run → same proof-test result. No randomness, no
  wall-clock dependence in the grading path.

---

## Environment Variables

```env
SUPABASE_URL= / NEXT_PUBLIC_SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=        # reads challenge_solutions, writes submissions (bypasses RLS)
SUPABASE_ANON_KEY= / NEXT_PUBLIC_SUPABASE_ANON_KEY=   # verifies the user's bearer token
GRADER_PORT=8787
GRADER_CORS_ORIGIN= / NEXT_PUBLIC_SITE_URL=
```

Start with `npm run grader`.

---

## Key Rules

- The grader runs on a Docker-capable host. It is **not** deployable to Vercel.
- It holds the service-role key; the browser never reads `challenge_solutions` or writes
  `submissions` directly.
- Test files are overlaid server-side and never sent to the client.
- `reference_diff` is returned only on a passing `/submit`, never from `/run`.
- A submission is recorded only on `/submit`. `/run` grades but records nothing.
