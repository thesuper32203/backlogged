# backlogged — Challenge Selection & Quality Rules

> These replace the old "domain / ticket authoring" rules. Challenges are **not authored**
> — they are mined from real `fix:` commits and proven RED→GREEN (see
> [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md)). The rules below govern what the
> pipeline accepts and what a human reviewer checks before publishing.

## Repo Rules (enforced by the pipeline)

- Repo must be **permissive** — SPDX license ∈ `MIT`, `Apache-2.0`, `BSD-2-Clause`,
  `BSD-3-Clause`, `ISC`, `0BSD`. (`discover.ts::isPermissive`)
- Repo must be JavaScript or TypeScript, not archived, and **≤ 80 MB** (`size_kb`).
- Repo must have a root `package.json` with a `test` script and **no `workspaces`**
  (single-package only — monorepos are rejected in `prefilter`).
- Test runner must be one the validator can parse: **jest, mocha, or vitest**.
- The repo must have a recognizable `src/` or `lib/` layout and at least one
  `*.test.*` / `*.spec.*` file (`detectProfile`).

## Candidate (Commit) Rules

- Subject must match a conventional bugfix prefix: `^fix(\(|:|!)`. (`runner.ts::KEEP_RE`)
- Exactly **one parent** — merge commits are skipped.
- The commit must touch **at least one source file and at least one test file**, so the
  fix is provable by the test it shipped with.
- The candidate must pass the **RED→GREEN invariant** in Docker:
  - broken snapshot + the PR's test hunk → **FAILS** (RED)
  - broken snapshot + the maintainer's fix → **PASSES** (GREEN)
  - the fix must introduce **no new test failures** (`broke.length === 0`).
- Only the test titles that flipped RED→GREEN become `proof_tests`.

## Difficulty Rule

Difficulty is derived mechanically (`runner.ts::difficulty`), taking the **harder** of:

- **by files changed in source:** ≤2 → easy, ≤5 → medium, else hard
- **by source LOC changed:** <50 → easy, ≤200 → medium, else hard

It is a single `easy | medium | hard` label, stored on `challenges.difficulty`.

## Grading Soundness Rules

- Challenges must be graded by running the repo's **real test suite** in Docker, with
  **no network** (`--network=none`), bounded memory/CPU, and a 60s timeout. Repos whose
  tests need network, a database, or a browser are out of scope.
- The grader overlays the user's edited **visible files** plus the **fixed test files**
  onto the broken snapshot — the user is graded against the same tests the maintainer's
  fix had to pass.
- A submission passes only when **every** `proof_test` passes **and** the edit introduces
  no new failures.

## Manual Review Rules (before `status = 'published'`)

The RED→GREEN gate proves mechanical soundness; a human still checks pedagogy:

- A junior dev can understand the visible files without deep domain context.
- The fix is genuinely scoped to the visible files (not "1 line here, 200 there").
- The `issue_title` reads clearly on its own. (Phase 1.5 replaces the commit subject
  with the real GitHub issue title via the API.)
- The challenge isn't a near-duplicate of another already published from the same repo.

## Standalone Rule

- Every challenge is standalone and completable without any other challenge's output.
