# backlogged — IssueCode Mined-Challenge Pipeline

This document describes the pipeline that turns real open-source `fix:` commits into
machine-verified challenges for the backlogged platform.

> **This replaces the retired synthetic-ticket pipeline.** There is no Gemini, no
> ExplainThisRepo, no GitHub Contents fetcher, and no `tickets`/`scenarios`/
> `test_cases` schema anymore. The pipeline is **deterministic** (no LLM): it mines a
> maintainer's real bugfix commit and proves it RED→GREEN inside Docker, so every
> published challenge ships with a machine-verified reference fix.

---

## What This Pipeline Does

1. **Discover** permissive JS/TS repos via the GitHub Search API.
2. **Auto-profile** each repo — detect its test runner, Node image, install command,
   and whether a build step is needed (no hand-written config).
3. **Mine** `fix:` commits from git history that touch both source and test files.
4. **Validate** each candidate in Docker by proving the invariant:
   - broken snapshot + the PR's test hunk → test **FAILS** (RED)
   - broken snapshot + the maintainer's fix → test **PASSES** (GREEN)
5. **Emit** a `challenge-*.json` per verified bug (with the maintainer reference diff).
6. **Publish** verified challenges into Supabase (`repos` / `challenges` /
   `challenge_solutions`) with the service-role key.
7. **Grade** user submissions at runtime via a Docker grader service that runs the
   repo's real test suite against the user's edited files.

This is an **admin/offline toolchain** — it runs when you want to add new challenges,
not on a user's request. The only thing it shares with the runtime app is Supabase.

---

## Project Structure

```
packages/
├── validator/
│   ├── src/
│   │   ├── discover.ts     # Stage 1: GitHub search + permissive filter + auto-profile
│   │   ├── runner.ts       # Stages 1–3: mine fix: commits, difficulty, write challenge JSON
│   │   ├── validator.ts    # RED→GREEN proof in Docker (reusable core)
│   │   ├── mine.ts         # manual per-repo CLI entry
│   │   ├── auto.ts         # fully automated discover→profile→mine→validate entry
│   │   └── spike.ts        # Phase-0 single-candidate spike
│   └── out/                # emitted challenge-*.json + discovery-report.json
├── publisher/
│   └── src/publish.ts      # upsert verified challenges into Supabase (service role)
└── grader/
    └── src/
        ├── server.ts       # Hono HTTP service (run / submit / file seeding)
        ├── grade.ts        # overlay user files + run tests once in Docker
        ├── ensureImage.ts  # build/cache one image per (repo, lockfile-hash)
        ├── db.ts           # service-role Supabase client (reads solutions, writes submissions)
        ├── env.ts          # config from .env / .env.local
        └── types.ts        # ChallengeRow / StoredProfile / GradeResult
```

Toolchain requirements: **Node ≥ 22.6** (uses `--experimental-strip-types` and
`process.loadEnvFile`) and a running **Docker** daemon. No Python.

---

## npm Scripts (repo root `package.json`)

| Script | Entry | What it does |
|---|---|---|
| `npm run auto [K] [N] [minStars]` | `validator/src/auto.ts` | Full automated run: discover → auto-profile → mine → validate. `K` viable repos (default 3), `N` candidates per repo (default 3), `minStars` (default 500). |
| `npm run mine` | `validator/src/mine.ts` | Manual per-repo mining against a cached clone. |
| `npm run spike` | `validator/src/spike.ts` | Validate a single hand-specified candidate (Phase-0 smoke test). |
| `npm run publish` | `publisher/src/publish.ts` | Read `validator/out/challenge-*.json` and upsert into Supabase. |
| `npm run grader` | `grader/src/server.ts` | Start the Docker grading HTTP service. |

---

## Environment Variables (`.env` / `.env.local` at repo root)

```
GITHUB_TOKEN=                       # optional — raises GitHub API rate limits
SUPABASE_URL=                       # or NEXT_PUBLIC_SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY=          # publisher + grader (bypasses RLS) — never bundle into the client
SUPABASE_ANON_KEY=                  # or NEXT_PUBLIC_SUPABASE_ANON_KEY — grader verifies the user's bearer token
GRADER_PORT=8787                    # grader listen port (default 8787)
GRADER_CORS_ORIGIN=                 # or NEXT_PUBLIC_SITE_URL (default '*')
```

The frontend reaches the grader via `NEXT_PUBLIC_GRADER_URL`.

---

## Stage 1 — Discovery + Auto-Profile (`validator/src/discover.ts`)

### Search

One GitHub Search request per language (TypeScript + JavaScript), interleaved and
deduped:

```
stars:{minStars}..60000 language:{typescript|javascript} archived:false
sort=stars order=desc
```

The upper star bound keeps mega-frameworks (React, VS Code) out of the candidate set —
their test setups are too complex to auto-profile reliably.

### Permissive filter (`isPermissive`)

| Check | Reason |
|---|---|
| SPDX license ∈ `mit`, `apache-2.0`, `bsd-2-clause`, `bsd-3-clause`, `isc`, `0bsd` | Legal — needed to republish code as a challenge |
| `size_kb > 0` and `size_kb ≤ 80_000` (~80 MB) | Giant monorepos are slow to clone and hard to profile |

### Pre-clone prefilter (`prefilter`)

Fetches the raw root `package.json` (no API rate limit) and rejects before wasting a
clone:

| Reject when | Reason |
|---|---|
| `workspaces` present | Monorepo — out of scope |
| No `scripts.test` | Nothing to run |
| No recognized runner | Validator's JSON parser only supports jest / mocha / vitest |

### Auto-profile (`detectProfile`) → `RepoProfile`

Detection is heuristic — the RED→GREEN gate is the safety net, so a wrong guess just
fails validation, it never produces a bad challenge.

| Field | How it's detected |
|---|---|
| `testRunner` + `reporter` | From `scripts.test`, then devDeps. `npx vitest run` (vitest), `npx jest --coverage=false` (jest), `npx mocha --require @babel/register` (mocha). |
| `image` | From `engines.node` (`pickNodeImage`), default `node:22`. |
| `installCmd` | From lockfile: `pnpm install` (pnpm-lock), `yarn install` (yarn.lock), else `npm install --no-audit --no-fund --legacy-peer-deps`. |
| `buildCmd` | `npm run build` only if a test file imports a built artifact (`dist/`, `lib/`, `build/`, package main). |
| `srcPathRe` | `^src/` or `^lib/`, whichever the repo uses. |
| `testPathRe` | `\.(test\|spec)\.[jt]sx?$`. |

The serialized profile (RegExps as strings) is stored on `repos.profile`; the grader
rehydrates it to build images and run tests.

---

## Stages 1–3 — Mining (`validator/src/runner.ts`)

`mineCandidates` walks `git log --no-merges` (default scan: 300 commits) and keeps a
commit when **all** hold:

- subject matches `^fix(\(|:|!)` (conventional-commit bugfix prefix)
- exactly one parent (skip merges)
- it touches **at least one source file** (`srcPathRe`, not a test) **and at least one
  test file** (`testPathRe`)

`difficulty(srcFileCount, loc)` takes the harder of two axes:

- by files: ≤2 → easy, ≤5 → medium, else hard
- by LOC changed in source: <50 → easy, ≤200 → medium, else hard

The PR number is parsed from a trailing `(#1234)` in the subject when present.

---

## Invariant — RED→GREEN Validation (`validator/src/validator.ts`)

For each candidate, `validate()` runs a side-effect-free proof:

1. Reconstruct the **broken snapshot** = `git archive` of the fix commit's parent
   (`broken_sha = fix_sha^`), piped through `tar` (never lets a `C:\` path reach tar's
   arg parser).
2. Split the maintainer diff by pathspec into `test.patch` (test files) and `src.patch`
   (source files).
3. In a fresh Docker container (files delivered via `docker cp`, npm cache shared via a
   named volume `issuecode-npm-cache`):
   - apply `test.patch` → install deps → `buildCmd?` → run the test files → **RED** report
   - apply `src.patch` → `buildCmd?` again → run the test files → **GREEN** report
4. Compare the **set of failing test titles**, not whole-suite exit codes. Tests that
   fail in both runs (unrelated/flaky) cancel out.

```
fixed = redFails \ greenFails   # failed → passed  (the proof set)
broke = greenFails \ redFails   # passed → failed  (a regression the fix introduced)
valid = fixed.length > 0 AND broke.length === 0
```

`proof_tests` = the `fixed` titles. Each runner writes a clean JSON report to a file so
npm/babel stdout noise can't corrupt it.

---

## Output — Challenge JSON (`validator/out/challenge-<key>-<pr|sha>.json`)

```json
{
  "id": "iamkun/dayjs#3012",
  "repo": "iamkun/dayjs",
  "license": "MIT",
  "issue_title": "fix: handle DST boundary in add()",
  "difficulty": "medium",
  "visible_files": ["src/index.js"],
  "tests": [{ "path": "test/timezone.test.js", "kind": "from-pr" }],
  "validation": {
    "broken_sha": "<parent sha>",
    "fix_sha": "<fix sha>",
    "image": "node:18",
    "src_loc_changed": 12,
    "proof_tests": ["Timezone add() crosses DST forward"]
  },
  "reference_diff": "<full maintainer diff between broken_sha and fix_sha>"
}
```

`auto.ts` also writes `out/discovery-report.json` with the run parameters, per-repo
summaries, and skip reasons.

---

## Publishing (`packages/publisher/src/publish.ts`)

`npm run publish` reads every `out/challenge-*.json`, groups by repo, then for each repo:

1. `fetchRepoMeta` (GitHub) + `cloneRepo` (reuses `.cache/repos`) + `detectProfile`.
2. **Upsert `repos`** on `full_name` — stores stars, language, `license` (SPDX
   uppercased), default branch, clone URL, size, and the serialized `profile`.
3. For each challenge, **upsert `challenges`** on `(repo_id, fix_sha)` — `pr_number`,
   `fix_sha`, `broken_sha`, `issue_title`, `difficulty`, `visible_files`, `test_files`,
   `proof_tests`, `src_loc_changed`.
4. **Upsert `challenge_solutions`** on `challenge_id` with the `reference_diff` (falls
   back to a live `git diff` if the JSON omitted it).

All writes use the **service-role key** (bypasses RLS). `challenge_solutions` has no
read policy, so the reference diff is only ever readable by the grader.

---

## Grading (`packages/grader/`)

A Hono HTTP service that must run on a **Docker-capable host** (not Vercel). The frontend
reaches it via `NEXT_PUBLIC_GRADER_URL`. See [backend-execution.md](backend-execution.md)
for the full grader design.

| Endpoint | Auth | Behavior |
|---|---|---|
| `GET /health` | — | Liveness probe. |
| `GET /api/challenges/:id/files/:path` | — | Seed the editor with a visible file's **broken-snapshot** contents (`git show broken_sha:path`). Rejects non-visible paths. |
| `POST /api/challenges/:id/run` | Bearer | Grade the submitted files; **records nothing** (iterative "run my tests"). |
| `POST /api/challenges/:id/submit` | Bearer | Grade, insert a `submissions` row, and reveal the `reference_diff` on a pass. |

`ensureImage` builds (and caches) one Docker image per **(repo, lockfile-hash)** with
`node_modules` baked in, so each grade only overlays the user's files plus the fixed
test files onto the broken snapshot and runs the test files once
(`--network=none --memory=2g --cpus=1.5`, 60s timeout). Outcome is `passed` when every
`proof_test` flips GREEN and the edit introduces no new failures.

---

## Good Repo Categories to Target First

- Developer libraries and SDKs with a real `test`/`spec` suite (dayjs, validator.js, zustand)
- Small-to-mid utilities with conventional-commit history (`fix:` prefixes)
- Single-package repos (the prefilter rejects workspaces/monorepos)

**Avoid:** monorepos, repos over ~80 MB, projects without jest/mocha/vitest, and repos
whose tests need a browser, a database, or network access (the grader runs
`--network=none`).

---

## Manual Review

The RED→GREEN gate proves a challenge is *mechanically* sound. You still review for
*pedagogy* before flipping `challenges.status` to `published`:

- Can a junior dev understand the visible files without deep domain context?
- Is the fix genuinely scoped to the visible files?
- Is the `issue_title` clear on its own? (Phase 1.5 will replace the commit subject
  with the real GitHub issue title via the API.)
