# Progress Log

## 2026-06-05 — Terminal stdout tab
- Files changed: `frontend/lib/piston.ts`, `frontend/app/api/run/route.ts`, `frontend/app/api/public-run/route.ts`, `frontend/app/api/reviews/submit/route.ts`, `frontend/components/shared/CodingSpace.tsx`
- Added a second "Output" tab to the terminal panel so users can see raw stdout from their code. The Piston harness now captures user print/console.log calls (Python via StringIO capture, JS via console.log intercept) and emits them on a `__BL_STDOUT__` sentinel line alongside the existing `__BL_RESULTS__` line. The API routes pass `stdout` through to the client. CodingSpace gains a `terminalTab` state and renders "Tests" (existing attempt list) or "Output" (last run's stdout) depending on which tab is active.

## 2026-06-05 — Themed scrollbars for code editor + terminal
- Files changed: `frontend/app/globals.css`, `frontend/components/shared/CodingSpace.tsx`
- The CodeMirror editor, terminal output panel, and ticket panel used the browser's default scrollbars, which clashed with the dark page chrome. Added custom scrollbar styling (`.cm-scroller` + a reusable `.themed-scroll` class): thin, transparent track, rounded `--border`-colored thumb that turns `--orange` on hover, using `scrollbar-width`/`scrollbar-color` for Firefox and `::-webkit-scrollbar*` for Chromium. Applied `themed-scroll` to the terminal output and ticket panels in `CodingSpace`.

## 2026-06-05 — Shortened all challenge titles (theme-based, LeetCode-style)
- Files changed: none (Supabase `backlogged` project, `challenges.title` data only)
- All 61 published challenges had long bug-describing titles (e.g. "merge_configs applies defaults over user settings instead of the reverse"). Renamed each to a short, themed, hint-keeping title (e.g. "Defaults Override User", "Off by a Zero", "Page Zero Wrap") via a single keyed UPDATE. Full bug detail still lives in `description`/`persona_message`, so no information lost. Old→new mapping retained in session for easy revert/tweak.

## 2026-06-05 — Added root README.md for contributor onboarding
- Files changed: `README.md` (new)
- Wrote a root README so a new collaborator can understand the app and set it up: overview, tech stack, repo layout, prerequisites, step-by-step local setup (npm install in `frontend/`, copy `.env.example` → `frontend/.env.local`, run `migrations/` + `npx @better-auth/cli migrate`, start Piston via `infra/piston`, `npm run dev` on :3000), full env-var table sourced from `.env.example`, key API routes, DB table overview, and the branch-off-`main` git workflow. Placeholders only — no secrets.

## 2026-06-04 — Dashboard sector orbit made clickable + separated from landing orbit
- Files changed: `components/dashboard/SectorOrbit.tsx` (new), `app/app/dashboard/DashboardClient.tsx`
- The dashboard previously imported the landing `SectorOrbit`, whose `SectorCard` received an `onSectorClick` prop but never attached an `onClick` handler — so dashboard sectors did nothing when clicked. Forked a dashboard-specific copy at `components/dashboard/SectorOrbit.tsx` and wired `onClick` on the card div to call `onSectorClick(sector.slug)` when the sector has challenges (`isClickable`/`hasData`).
- Cursor now reflects clickability (`pointer` only when the sector has challenges), and the dashboard label under each clickable sector reads `VIEW CHALLENGES` instead of the marketing `DEMAND`.
- `DashboardClient` now imports the dashboard copy; the landing `components/landing/SectorOrbit.tsx` is unchanged and stays decorative on the home page. Clicking a sector with challenges sets `selectedSlug`, which renders `DomainChallengeList` (filtered by `c.domains.some(d => d.slug === slug)`) at the bottom of the screen — wiring that already existed but was unreachable.

## 2026-06-04 — Landing CTAs gated behind a "try it" challenge
- Files changed: `app/api/public-run/route.ts` (new), `app/start/page.tsx` (new), `components/shared/CodingSpace.tsx`, `lib/reviews.ts`, `components/landing/HeroSection.tsx`, `components/landing/LandingNav.tsx`, `components/landing/FinalCTASection.tsx`
- The "Get started" (hero), "Browse challenges" (nav, desktop + mobile), and "Browse challenges →" (final CTA) buttons now route to `/start` instead of `/onboarding` / `/challenges`. `/start` renders the published challenge `apply_promo_code divides by 10 instead of 100` (id `9bc42198-…`) in a new public mode of `CodingSpace`.
- Added `isPublic` prop to `CodingSpace`: hides the AI-review/reviews UI, makes Reset client-only, swaps the app header to `mode="public"`, points the panel back-link to `/`, and on a passing run shows a success state and `router.push("/onboarding")` after 2.5s.
- `runCode(challengeId, code, isPublic)` routes to the new `/api/public-run` endpoint, which grades via Piston without a session. Abuse is bounded by an IP-keyed rate limit and by restricting execution to `status='published'` challenges; it writes no `reviews` rows.
- Note: the footer's small "Browse challenges" text link (LandingFooter) still points to `/challenges` — left as-is since it isn't one of the three named buttons.

## 2026-06-04 — Feedback modal via profile dropdown
- Files changed: `components/dashboard/AppHeader.tsx`, `components/dashboard/FeedbackModal.tsx` (new), `app/api/feedback/route.ts` (new), Supabase migration `create_app_feedback`
- Added "Feedback" item to the profile dropdown. Clicking it closes the menu and slides up a bottom-sheet modal with a 5-star rating and a text field. On submit, POSTs to `/api/feedback` which inserts into `public.app_feedback` (user_id, rating, comment). Shows a thank-you state then auto-closes. Backdrop click also dismisses.

## 2026-06-04 — User dashboard with SectorOrbit progress + Challenge of the Day
- Files changed: `app/app/dashboard/page.tsx` (new), `app/app/dashboard/DashboardClient.tsx` (new), `components/dashboard/ChallengeOfDay.tsx` (new), `components/dashboard/DomainChallengeList.tsx` (new), `lib/challenges-server.ts`, `components/landing/SectorOrbit.tsx`, `components/dashboard/AppHeader.tsx`, `components/auth/GoogleButton.tsx`, `components/auth/GitHubButton.tsx`, `components/landing/LandingNav.tsx`, `app/page.tsx`
- Created `/app/dashboard` as the authenticated home page. Signed-in users are redirected there from `/` and after OAuth login. The page shows a greeting, a SectorOrbit visualization with per-user domain completion percentages drawn from the user's `reviews` table, and a Challenge of the Day card (deterministic daily pick via `dayOfYear % count`). Clicking a sector card shows a filtered challenge list inline without navigating away. All auth callback URLs updated from `/app/challenges` to `/app/dashboard`.

## 2026-06-04 — SectorOrbit moved to hero, demo editor removed
- Files changed: `frontend/components/landing/HeroSection.tsx`, `frontend/app/page.tsx`
- Replaced the interactive CodeMirror demo editor in the hero right column with the SectorOrbit animation. Grid ratio changed from equal `lg:grid-cols-2` to `lg:grid-cols-[5fr_7fr]` (wider right column) to match NeetCode-style layout. Removed standalone SectorOrbitSection from page.tsx. HeroSection simplified to a server-friendly client component — no state, no CodeMirror deps.

## 2026-06-03 — Piston migrated to Google Cloud VM
- Files changed: `frontend/.env.local`, `memory/reference_piston_grading.md`
- Moved Piston from Fly.io to GCE e2-micro (us-east1, 35.185.75.67). Railway had insufficient disk for Python runtime; Oracle Cloud had no free-tier capacity. GCP always-free e2-micro has 30GB disk — plenty for Python 3.10.0 + Node 18.15.0. Updated PISTON_URL in Vercel and local env.

## 2026-06-03 — Piston self-hosted deployment to Railway + Vercel prod setup
- Files changed: `piston/Dockerfile` (new), `piston/entrypoint.sh` (new)
- Added self-hosted Piston code execution server for production deployment
- Created custom Docker image extending `ghcr.io/engineer-man/piston` with an entrypoint script that auto-installs Python, JavaScript, and Java runtimes on first boot; skips re-install if volume cache is present
- Deployed to Railway (project: calm-communication, service: backlogged) — public URL: `https://backlogged-production.up.railway.app`; port 2000 exposed
- Added Railway volume mounted at `/piston/packages` to persist installed runtimes across container restarts
- Set `PISTON_URL=https://backlogged-production.up.railway.app` in Vercel production environment variables
- No code changes required — `/api/run` already reads `PISTON_URL` dynamically
- New tech: Railway (Docker hosting, free $5/mo credit tier), Vercel CLI (`vercel env add`)
- Architecture note: Piston is stateless per-execution so horizontal scaling (multiple Railway replicas) is viable when traffic grows; vertical scaling (more RAM/CPU) is the simpler near-term option

## 2026-06-02 — feat: user profile avatar dropdown + settings page
- Files changed: `frontend/components/dashboard/AppHeader.tsx`, `frontend/components/dashboard/BrowsePage.tsx`, `frontend/components/shared/TicketDetail.tsx`, `frontend/components/shared/CodingSpace.tsx`, `frontend/app/app/challenges/page.tsx`, `frontend/app/app/challenges/[id]/page.tsx`, `frontend/app/app/challenges/[id]/code/page.tsx`, `frontend/app/app/settings/page.tsx`
- Replaced username text button in AppHeader with a circular avatar (shows OAuth profile image or initial letter fallback). Dropdown now has a username label, Settings link, and Sign out. Added outside-click handler to close menu. Created empty /app/settings page with auth guard.

## 2026-06-03 — Fix: record completion when Submit passes all tests
- Files changed: `frontend/app/api/run/route.ts`
- When `/api/run` returns `allPassed: true`, now inserts a row into `reviews` (no AI feedback) so the challenge appears as "completed" on the ticket list. Root cause: Submit button called `/api/run` (no DB write) while only the Review button hit `/api/reviews/submit` (which writes to DB), so passing on first try was never stored.

## 2026-06-02 — Admin portal: edit fields + test-in-editor
- Files changed: `frontend/app/admin/challenges/actions.ts`, `frontend/app/admin/challenges/[id]/page.tsx`, `frontend/app/admin/challenges/[id]/edit/page.tsx` (new), `frontend/app/admin/challenges/[id]/edit/EditChallengeForm.tsx` (new)
- Added `updateChallenge` server action — patches title, description, expected_behavior, acceptance_criteria, constraints, difficulty, language, file_name, entry_function, all persona fields
- Added `/admin/challenges/[id]/edit` route: server page fetches row, passes to client `EditChallengeForm` with controlled inputs and `useActionState`
- Updated admin detail page: replaced single "Open as user" link with "Edit fields" (→ edit page) and "Test in editor" (→ `/app/challenges/[id]/code`, which has no status filter so works for drafts)

## 2026-06-02 — Add domains schema (many-to-many) to challenges
- Files changed: frontend/lib/supabase/database.types.ts
- Created `domains` table (id, name, slug, description) and `challenge_domains` join table in Supabase with RLS + public-read policies. Seeded 6 domains: Fintech, AI/ML, Frontend, Backend, Full Stack, Logistics. Updated local TypeScript database types to match.

## 2026-06-02 — Full site dark redesign (NeetCode-inspired)
- Files changed: frontend/app/globals.css, frontend/tokens.css, frontend/design.md, frontend/components/landing/HeroSection.tsx, frontend/components/landing/LandingFooter.tsx, frontend/.hallmark/log.json
- Replaced warm cream editorial theme with dark charcoal / Geist Bold / orange-accent modern-minimal system. Landing hero redesigned as split layout: bold left headline with "formidable" in orange, code diff mockup on the right. Footer changed from orange background to near-black. Fixed circular `--font-sans` reference in @theme inline so Geist loads globally. Node_modules junction created in worktree so dev server can run from the worktree branch.

## 2026-06-01 — Fix prod sign-in "Invalid origin" (Better Auth trustedOrigins)
- Files (edit): frontend/lib/auth.ts
- GitHub/Google sign-in failed on Vercel with an "Invalid origin" alert. Root cause: trustedOrigins only listed localhost, so Better Auth's origin-check middleware rejected requests from the Vercel deploy domain (backlogged-finished-<hash>-...vercel.app).
- Added a targeted wildcard `https://backlogged-finished-*.vercel.app` (Better Auth `*` = `[^/\\]*?`, matched against URL origin) plus the stable alias. Covers every per-deploy hash URL without re-listing.
- Still required in Vercel (Production env, then redeploy): BETTER_AUTH_URL=https://backlogged-finished.vercel.app and BETTER_AUTH_SECRET — both were undefined in prod (see build logs: "default secret" + "Base URL could not be determined"). OAuth callback URLs must be registered in Google/GitHub consoles for the prod domain.

## 2026-06-01 — Auth: social-only (Google + GitHub), drop email/password
- Files (edit): frontend/lib/auth.ts (removed emailAndPassword/emailVerification/Resend; conditional google+github socialProviders), frontend/lib/auth-client.ts (export signIn/signOut/useSession only), frontend/app/actions/auth.ts (reduced to signOut), frontend/components/auth/{GitHubButton,LoginForm,SignupForm}.tsx, .env.example, frontend/.env.local
- Files (new): GitHubButton wired to authClient.signIn.social({provider:'github'})
- Files (removed): app/auth/{forgot-password,reset,verify,verify-sent}, components/auth/{ForgotPasswordForm,ResetPasswordForm,ResendEmailForm,AuthInput,PasswordInput,AuthDivider,InlineError}
- Login/Signup now render only "Continue with Google" + "Continue with GitHub". Email/password and the verify/reset flows are gone. Needs GITHUB_CLIENT_ID/SECRET (redirect URI ${BETTER_AUTH_URL}/api/auth/callback/github) + GOOGLE_CLIENT_ID/SECRET.
- Verified: tsc clean; /login 200 with both provider buttons and no email field.
- (Earlier same day) had disabled email verification when going email-free; now email auth removed entirely.

## 2026-06-01 — Migrate Supabase Auth → Better Auth
- Files (new): frontend/lib/auth.ts, frontend/lib/auth-client.ts, frontend/lib/session.ts, frontend/lib/supabase/admin.ts, frontend/app/api/auth/[...all]/route.ts, migrations/20260601_repoint_fks_to_better_auth.sql
- Files (edit): frontend/app/actions/auth.ts, frontend/proxy.ts, frontend/components/auth/{GoogleButton,SignupForm,ResetPasswordForm}.tsx, frontend/app/auth/reset/page.tsx, frontend/app/app/challenges/{page,[id]/page,[id]/code/page}.tsx, frontend/lib/grader.ts, frontend/lib/supabase/database.types.ts, .env.example, frontend/.env.local, frontend/package.json
- Files (removed): frontend/lib/supabase/middleware.ts, frontend/app/auth/callback/route.ts
- Replaced Supabase Auth with Better Auth (1.6.13) using the built-in Kysely/pg adapter over the existing Supabase Postgres (DATABASE_URL). emailAndPassword + conditional Google provider + Resend verify/reset emails (lazy, no-op without RESEND_API_KEY) + nextCookies() plugin. Server actions rewritten to auth.api.*; proxy.ts gates /app via getSessionCookie, real validation via auth.api.getSession (lib/session.ts).
- Ran `npx @better-auth/cli migrate` against the session-mode :5432 connection (created user/session/account/verification). SQL migration repointed submissions.user_id + profiles.id (uuid→text) to public."user"(id), dropped obsolete auth.uid() RLS policies; user-scoped reads now use a service-role admin client gated on the Better Auth session.
- Verified: tsc clean; get-session 200; email/password signup creates a text-id user row; proxy redirects unauthenticated /app; signup page shows Name field. Pending user creds: GOOGLE_CLIENT_ID/SECRET + RESEND_API_KEY (full login blocked until verification email can send).
- Follow-up: grader submissions no longer carry a user id (Supabase JWT removed) — TODO in frontend/lib/grader.ts.

## 2026-05-30 — Frontend rework to challenges + old-pipeline removal (Stages 5–6)
- Files changed: routes renamed `(app/)tickets/[slug]` → `(app/)challenges/[id]`; new `frontend/lib/challenges.ts` (replaces `mock-tickets.ts`) + `frontend/lib/grader.ts`; rewrote `components/shared/{TicketDetail,TicketCard,CodingSpace}.tsx` + `components/dashboard/BrowsePage.tsx`; updated route links in AppHeader, landing components, auth flows, middleware; `.env.example`, `CLAUDE.md`. Deleted `pipeline/`, `run_pipeline.py`, `requirements.txt`, `mock-tickets.ts`, stray `nul`.
- Frontend reads `challenges` (+ `repos` join) instead of `tickets`; wording/routes are now "challenge". Removed the Sandpack live-preview pane and the `is_preview` / preview-vs-logic split. `CodingSpace` keeps the CodeMirror editor + file tree, seeds visible files from the grader's `GET /files`, and wires **Run tests** / **Submit** to the grader (per-proof-test pass/fail; reference diff revealed on a pass). Completion derives from `submissions.outcome='passed'`.
- Verified: `tsc --noEmit` clean for the Node toolchain and the frontend; `next dev` compiles ("Ready"). A live browser snapshot of `/challenges` was blocked by a Next 16 single-instance dev-server lock under the preview harness (environmental) — left for manual UI testing.
- Stage 6: removed the retired Python synthetic-ticket pipeline and refreshed `CLAUDE.md`. Stale design docs (arch-overview, BACKLOGGED_PIPELINE, backend/frontend-execution, mvp-scope, page-ticket-workspace, blueprint-contradictions, rules) flagged for a follow-up refresh.

## 2026-05-30 — Publisher + Docker grader (Stages 3–4)
- Files changed: `packages/publisher/src/publish.ts` (new), `packages/grader/src/{types,env,db,ensureImage,grade,server}.ts` (new), `packages/validator/src/{validator,runner,discover,spike}.ts` (path-decode + exports + typing), `package.json`, `tsconfig.json`
- **Publisher** (`npm run publish`): reads `out/challenge-*.json`, re-derives each repo's profile via `detectProfile()` on a cached clone + GitHub repo metadata, captures `reference_diff` (challenge field or `git diff` fallback), and upserts `repos`/`challenges`/`challenge_solutions` with the service-role key. Verified: seeded 3 repos (dayjs/jest, validator.js/mocha, zustand/vitest) + 14 unique challenges (16 files, 2 dup fix-shas collapsed by the `(repo_id, fix_sha)` upsert).
- **Grader** (`npm run grader`, Hono): `POST /api/challenges/:id/run` and `/submit`, `GET /api/challenges/:id/files/:path`. Builds one Docker image per `(repo, lockfile-hash)` with `node_modules` baked in (`ensureImage`), overlays the user's edited source + the fixed test files onto the broken snapshot, runs the real test command once, and compares failing titles to `proof_tests`. `/submit` records a `submissions` row and reveals `reference_diff` only on pass. Reuses validator internals (`dockerCp`, `between`, `failingTitles`, `git`).
- Fixed a latent bug in the vendored code: `new URL(import.meta.url).pathname` percent-encodes the space in "VSCode projects", breaking `OUT_DIR`/`ROOT`/clone cache — wrapped in `decodeURIComponent`. Also annotated `spawnSync` results as `SpawnSyncReturns<string>` so the toolchain passes `tsc --noEmit` cleanly.
- Grader code is type-clean; the live RED→GREEN grade still needs a running Docker engine (deferred — grader is designed to run on a Docker host, not Vercel).

## 2026-05-30 — Vendor the issuecode pipeline (Stage 2)
- Files changed: `packages/validator/**` (new, vendored), `package.json` (new root), `tsconfig.json` (new root), `.gitignore`
- Vendored the issuecode mining pipeline (validator/runner/discover/auto/mine/spike + 17 example challenge JSONs) into `packages/validator/`. Added a root Node toolchain `package.json` (`type:module`, `node>=22.6`, scripts auto/mine/spike/publish/grader) and `tsconfig.json`; the `frontend/` Next app stays standalone.
- Applied PRD §10 to `runner.ts`: each challenge JSON now carries a top-level `reference_diff` (`git diff broken_sha fix_sha`) so downstream never needs the local clone.
- Requires Node ≥22.6 (machine had v20; switched to installed 22.14.0 via nvm). The mining pipeline uses only Node built-ins — no npm install needed to mine. Verified `runner.ts` imports cleanly under `--experimental-strip-types`.

## 2026-05-30 — Replace ticket-gen with issuecode pipeline: DB migration (Stage 1)
- Files changed: `migrations/20260530_replace_tickets_with_challenges.sql` (new), `frontend/lib/supabase/database.types.ts` (new)
- Switching from AI-synthesized tickets to the deterministic issuecode mined-challenge pipeline. Dropped the old synthetic-ticket tables (`tickets`, `ticket_files`, `test_cases`, `scenarios`, `scenario_checks`, `completed_tickets`, old `submissions`, old `repos`) and recreated `repos`/`challenges`/`challenge_solutions`/`submissions` per the pipeline's IMPLEMENTATION_PRD §3. `profiles` (user accounts) kept untouched. Completion is now derived from `submissions.outcome='passed'` (no `completed_tickets` table).
- Applied via Supabase MCP `apply_migration` (project `qsechzxozitczvbebjao`); regenerated TS types. RLS: public read on repos + published challenges; users read/insert own submissions; `challenge_solutions` has no read policy (service-role only). This also fixed the prior critical "RLS disabled on public.repos" advisory.

## 2026-05-29 — Frontend repo sourcing for Sandpack
- Files changed: `pipeline/search.py`, `pipeline/fetcher.py`, `run_pipeline.py`
- Added `--frontend`, `--dry-run`, `--limit` flags to `run_pipeline.py` for safe candidate scouting
- `search_frontend_repos()` runs topic-focused queries (react-component, vue-components, etc.) then a broad JS/TS language fallback, deduped by full_name
- `validate_frontend_repo()` checks for a Sandpack entry point, rejects next.config/action.yml/CLI bin, rejects server/CLI deps (express, commander, etc.)
- `validate_sandpack_entry()` and `_should_fetch_frontend()` in fetcher cap frontend repos at 80 files and skip test/coverage/storybook dirs
- Dry-run of 30 repos yields ~5 quality React UI component candidates (react-colorful, react-email-editor, echarts-for-react, react-intersection-observer)

## 2026-05-29 — Store repo URL + star count on tickets
- Files changed: `migrations/add_repo_url_stars_to_tickets.sql` (new), `pipeline/db.py`, `frontend/lib/mock-tickets.ts`, `frontend/components/shared/TicketCard.tsx`, `frontend/components/shared/TicketDetail.tsx`, `frontend/components/dashboard/BrowsePage.tsx`, all four ticket page routes
- Added `repo_url TEXT` and `repo_stars INTEGER` columns to `tickets`. Pipeline now writes `repo["html_url"]` and `repo["stargazers_count"]` at insert time. Frontend shows ⭐ star count on ticket cards and on detail page; detail page shows the repo name as a clickable link (↗) to GitHub.
- **DB migration required**: run `migrations/add_repo_url_stars_to_tickets.sql` against Supabase before deploying.

## 2026-05-29 — Deployed frontend to Vercel
- Files changed: `frontend/.vercel/` (created by CLI)
- Deployed `frontend/` as `backlogged-finished` project on Vercel; set env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`; production URL: https://backlogged-finished.vercel.app

## 2026-05-29 — Duplicate email check on signup
- Files changed: `frontend/app/actions/auth.ts`, `frontend/components/auth/SignupForm.tsx`
- `signUp` now detects when Supabase silently accepts a duplicate email (identities array is empty) and returns a sentinel error `EMAIL_ALREADY_EXISTS`. `SignupForm` renders a friendly inline message with a "Log in instead?" link to `/login` for that case.

## 2026-05-29 — Sandpack live preview wired into CodingSpace
- Files changed: `frontend/components/shared/CodingSpace.tsx`, `frontend/app/app/tickets/[slug]/code/page.tsx`, `frontend/package.json` (added `@codesandbox/sandpack-react`)
- Added a Code/Preview toggle to the main panel of CodingSpace. Preview tab mounts `SandpackProvider` with `SandpackPreview` + `SandpackConsole`, fed by the editor's files. CodeMirror edits push into Sandpack state on a 300ms debounce so the iframe re-renders live. Template comes from `tickets.codebase.template` (per-ticket override), falling back to `vanilla`. Validated against a whitelist of known Sandpack templates before being passed to the provider. File paths are normalized to leading-slash form for Sandpack.

## 2026-05-28 — Coding space UI
- Files changed: `frontend/components/shared/CodingSpace.tsx` (new), `frontend/app/app/tickets/[slug]/code/page.tsx` (new), `frontend/components/shared/TicketDetail.tsx`
- Created split-panel coding workspace at `/app/tickets/[slug]/code`: left panel shows ticket objective + acceptance criteria + Submit button; right panel has file tabs (with lock icons for read-only files), full file path breadcrumb, and code display area. Clicking a tab swaps the displayed file content. Added "Start Coding →" CTA button to TicketDetail in auth mode. No execution logic wired yet — UI only.

## 2026-05-28 — Wire ticket browser to real Supabase data
- Files changed: `frontend/lib/mock-tickets.ts`, `frontend/components/dashboard/BrowsePage.tsx`, `frontend/app/tickets/page.tsx`, `frontend/app/app/tickets/page.tsx`
- Removed MOCK_TICKETS constant; renamed MockTicket → Ticket. Both page server components now fetch from `tickets` + `ticket_files` tables via Supabase. Auth page also queries `completed_tickets` to mark completed state per user. Mapping: description → excerpt, !editable → locked. Public page uses anon read policy (already permissive). Type-checked clean.

## 2026-05-28 — Supabase auth fully wired
- Files changed: `frontend/lib/supabase/{client,server,middleware}.ts`, `frontend/proxy.ts`, `frontend/app/actions/auth.ts`, `frontend/app/auth/callback/route.ts`, `frontend/components/auth/{LoginForm,SignupForm,ForgotPasswordForm,ResetPasswordForm,ResendEmailForm,GoogleButton}.tsx`, `frontend/components/auth/PasswordInput.tsx`, all auth pages, `frontend/components/dashboard/{AppHeader,BrowsePage}.tsx`, `frontend/app/app/tickets/page.tsx`
- Installed @supabase/supabase-js + @supabase/ssr. Created browser/server/proxy Supabase clients. Added proxy.ts (Next.js 16) to protect /app/* routes and redirect authed users away from /login+/signup. Server Actions for signIn, signUp, signOut, resetPassword, updatePassword, resendVerification. OAuth callback route handler. Replaced GitHubButton with GoogleButton. Extracted all forms as client components using useActionState. AppHeader sign out wired. /app/tickets fetches username from profiles table. Resend button styled orange.

## 2026-05-28 — Auth pages static UI
- Files changed: `frontend/components/auth/AuthShell.tsx`, `AuthInput.tsx`, `PasswordInput.tsx`, `InlineError.tsx`, `GitHubButton.tsx`, `AuthDivider.tsx`, `frontend/app/login/page.tsx`, `signup/page.tsx`, `auth/forgot-password/page.tsx`, `auth/verify-sent/page.tsx`, `auth/reset/page.tsx`, `auth/verify/page.tsx`
- Created 6 shared auth components and 6 route pages covering the full auth flow; static UI only, no Supabase wired yet. Fixed lucide-react v1 breaking change (Github icon removed — replaced with inline SVG).

## 2026-05-28 — Hallmark brutal-yc full frontend redesign
- Files changed: `frontend/app/globals.css`, `frontend/components/landing/LandingNav.tsx`, `HeroSection.tsx`, `HowItWorksSection.tsx`, `AudienceSection.tsx`, `FinalCTASection.tsx`, `LandingFooter.tsx`, `frontend/components/auth/AuthShell.tsx`, `AuthInput.tsx`, `PasswordInput.tsx`, `GitHubButton.tsx`, `frontend/components/shared/TicketCard.tsx`
- Files created: `frontend/design.md`, `frontend/tokens.css`, `frontend/.hallmark/log.json`
- Replaced shadcn default palette with custom brutal-yc OKLCH tokens anchored on #ff4000 (YC orange). Set --radius: 0rem globally (zero border-radius everywhere). Hero headline scaled to clamp(3rem,8vw,6.5rem) left-aligned. Step numbers become orange. Auth card gets 2px orange top rule. All bg-zinc-* hardcodes replaced with token-based bg-secondary/bg-card.

## 2026-05-28 — Hallmark yc-editorial full shift (studied-DNA from YC)
- Files changed: `frontend/app/layout.tsx`, `frontend/app/globals.css`, `frontend/tokens.css`, `frontend/design.md`, `frontend/components/landing/HeroSection.tsx`, `frontend/components/landing/LandingFooter.tsx`
- Auto-adapted (no edits needed): all other landing, auth, and shared components
- Full theme shift from dark brutal-yc → light yc-editorial. Palette: warm cream paper oklch(0.96 0.012 88), near-black ink, orange scarcity (logo mark only). Added Cormorant Garamond (next/font/google, normal + italic) as display face for hero. Removed `dark` class from html element. Remapped --primary → near-black CTA, --accent → ghost hover bg (not orange). HeroSection redesigned as centered Cormorant Garamond manifesto with inline italic `<em>`. LandingFooter rebuilt as true black footer with Product/Account/Legal link columns and orange wordmark. design.md updated to yc-editorial theme with orange discipline doctrine.

## 2026-05-28 — Pipeline scaffold
- Files changed: `pipeline/__init__.py`, `pipeline/search.py`, `pipeline/fetcher.py`, `pipeline/explainer.py`, `pipeline/ticket_gen.py`, `pipeline/db.py`, `run_pipeline.py`, `requirements.txt`
- Created the full ticket ingestion pipeline scaffold: GitHub repo search/filter, file fetching, ExplainThisRepo wrapper, Gemini ticket generation, and Postgres insert with validation guards. Entry point is `run_pipeline.py`.

<!-- Append entries here. Format:
## YYYY-MM-DD — short title
- Files changed: <list>
- What changed and why
-->

## 2026-05-28 — Frontend scaffold + landing page
- Files changed: frontend/ (Next.js 16 app, full scaffold), .claude/launch.json, app_log/progress.md
- Scaffolded Next.js 16.2.6 app with Tailwind + shadcn/ui (base-ui variant) in frontend/
- Built marketing landing page (/) with 7 sections: nav, hero, how-it-works, sample ticket, audience, final CTA, footer
- Key discovery: Next.js 16 shadcn Button uses @base-ui/react/button — no asChild prop; use buttonVariants on Link instead
- Dark mode forced via `dark` class on <html>; verified body background is near-black oklch(0.145 0 0)
- TicketCard is a shared component (components/shared/) to be reused on /tickets

## 2026-05-27 — Design doc session: arch overview, MVP scope, execution-layer split

- Files created: `arch-overview.md`, `mvp-scope.md`, `file-routing.md`, `frontend-execution.md`, `backend-execution.md`
- Files deleted: `implementation-guide.md`
- Files modified: `arch-overview.md` (twice — once to fold in resolved open questions, once to repoint links), `mvp-scope.md` (link repointing)

### What changed and why

1. **Wrote `arch-overview.md`** — single source of truth for how the system fits together. Covers product summary, ASCII component diagram, the two distinct runtime paths (user-facing app vs. offline admin pipeline), single-ticket lifecycle, tech stack table, cross-doc references. Used **backlogged** throughout — confirmed with user that "Moss" in the prompt was a temp name to be replaced.

2. **Resolved all open questions in `arch-overview.md`** through clarifying rounds with the user:
   - Auth: **Supabase Auth** (paired with Supabase Postgres in one project)
   - Marketing site: **same React app**, `/` is marketing, `/app/*` is the product
   - Hosting: **Vercel (frontend) + Fly.io (FastAPI + Judge0) + Supabase (Postgres + Auth)** — all free to start, Judge0 needs ~$5–10/mo Fly VM only when deployed
   - Frontend framework: **Next.js (App Router)** — chosen over Vite because marketing + app share a codebase and SSR helps the landing page
   - User progress model: **`completed_tickets (user_id, ticket_id, completed_at)`** — no leaderboard/streak/XP in v1
   - Pipeline trigger: **local CLI** (`python run_pipeline.py`), manual review before tickets go live
   - Pipeline language scope: **Python, Java, JavaScript** initial targets
   - All folded into the tech stack table; Open Questions section now empty.

3. **Wrote `mvp-scope.md`** — what ships in v1, what explicitly doesn't.
   - Hard call: **MVP is frontend-only.** Reasoning captured in a comparison table — backend/full-stack require paid Fly infra for Judge0, frontend ships on $0.
   - 9-step build sequence: schema → seed pipeline → app skeleton → auth → browser → workspace → submit/grade → results → marketing.
   - Out-of-scope table covers profiles, leaderboards, streaks/XP, filters, AI review, payments, teams, comments, submission history UI, mobile workspace, admin web UI, extra OAuth providers.
   - **Launch threshold: 20 reviewed frontend tickets across 4–6 repos** spanning at least 2 of the 3 target languages.
   - 8 binary success criteria, including a launch-week pipeline ingest to prove the content engine works on fresh repos.

4. **Split `implementation-guide.md` (800 lines) into three problem-scoped docs**:
   - `file-routing.md` — shared layer: ticket config, file extraction endpoint, editor (CodeMirror) setup, submission validation, full DB schema. Added `completed_tickets` to the schema.
   - `frontend-execution.md` — Sandpack rendering, scenario JSON shape, check types, grading flow under Playwright headless. The only execution doc live in MVP.
   - `backend-execution.md` — Judge0 setup, backend test cases, full-stack chaining. Marked **v2 — not built yet** at the top per user's call.
   - Sandpack and Judge0 content are now fully separated, per the user's ask.
   - Deleted `implementation-guide.md`. Updated 6 cross-references in `arch-overview.md` and `mvp-scope.md` to point at the new files.

### State at end of session

- Design docs complete: `arch-overview.md`, `mvp-scope.md`, `file-routing.md`, `frontend-execution.md`, `backend-execution.md`.
- Two more design docs planned but not yet written: `arch-auth.md`, `page-ticket-workspace.md`.
- No code written yet. Next session can either continue the design pass (auth + workspace docs) or start step 1 of the build sequence (Supabase project + schema migration).

## 2026-05-27 — Design docs continued: auth + workspace page

- Files created: `arch-auth.md`, `page-ticket-workspace.md`
- Files modified: `arch-auth.md` (folded in 5 resolved questions), `page-ticket-workspace.md` (folded in 4 resolved questions)

### What changed and why

1. **Wrote `arch-auth.md`** — authentication architecture doc.
   - Provider table (Supabase / Clerk / Auth0 / NextAuth) with Supabase Auth marked as locked.
   - User model: Supabase owns `auth.users`; we own `public.profiles` (FK to auth.users.id). Postgres trigger creates a profile row on first sign-in.
   - Session strategy: JWT via `@supabase/ssr`, httpOnly cookies, stateless verification on FastAPI with shared JWT secret.
   - Route + API boundary tables (public vs auth-required). Anonymous browsing of `/tickets` and `/tickets/:id`; auth gates `/app/*` and file/submit endpoints.
   - Admin model: no in-app `is_admin` flag for MVP. Pipeline uses Supabase service role key directly.

2. **Resolved 5 open questions in `arch-auth.md`**:
   - Email verification: **required** for email/password signups. GitHub OAuth bypasses. Full sign-up flow diagram added.
   - Password reset: in-app at `/auth/reset` (not Supabase hosted UI). Flow diagram added.
   - Username generation: auto-generated as `user_<first 8 chars of UUID>` via Postgres trigger; SQL included.
   - Account deletion: moved to "Out of Scope for MVP" section. v2 work for GDPR/CCPA compliance.
   - Rate limits: concrete MVP defaults table — public/IP 60/min, auth/sub 120/min, submit/sub 10/hr per ticket + 60/hr global, auth endpoints 10 per 15min/IP. In-memory single-instance; Redis when scaled out.

3. **Wrote `page-ticket-workspace.md`** — the workspace page where users solve tickets.
   - 3-column desktop layout (ticket panel / editor / Sandpack preview) + bottom results drawer. ASCII wireframe.
   - 11-component tree with one-line responsibilities each. Uses Sandpack's compound API (Provider + CodeEditor + Preview) so panels stay separate; Sandpack's editor is CodeMirror under the hood.
   - State: no global store. Sandpack owns file content; `useReducer` for submission state machine; URL hash for active tab.
   - Autosave: `localStorage` only, debounced 1s. Server-side drafts rejected for MVP.
   - 7-state submit button machine: idle / submitting / grading / done / error / rate-limited. Rate-limit countdown derived from `Retry-After` header.
   - 9-state error table (404, 403, network failure, Sandpack build error, 429 rate limit, 5xx not recorded, grader timeout per-scenario, lost connection, stale JWT, draft conflict).
   - v2 variants: backend → `TerminalPane` instead of `SandpackPreview`; full-stack → tabbed shell. Component tree absorbs both without redesign.
   - Mobile: desktop-only at <1024px viewport, with a block screen + back-to-catalog link.

4. **Resolved 4 open questions in `page-ticket-workspace.md`**:
   - "Run" button: rejected. Submit is the only grading action for MVP.
   - Draft retention: **7 days untouched**. Added `updatedAt` timestamp to draft schema, eviction on mount + lightweight sweep on app startup.
   - Keyboard shortcut: **Cmd+Enter / Ctrl+Enter** registered globally on the workspace page, no-op when button is disabled. Hint chip in the button label for discoverability.
   - Difficulty dot visual: three-dot pattern — `●○○` easy / `●●○` medium / `●●●` hard. Filled = accent color, empty = muted-foreground. Reused on ticket cards in `/tickets` and `/app/tickets`.

### State at end of session

- **All four design docs are complete with zero open questions:** `arch-overview.md`, `mvp-scope.md`, `arch-auth.md`, `page-ticket-workspace.md`.
- Execution-layer docs also complete: `file-routing.md`, `frontend-execution.md`, `backend-execution.md` (v2-banner).
- No code written yet. Next session can begin step 1 of the MVP build sequence: create the Supabase project and apply the schema from `file-routing.md` + the `profiles` table from `arch-auth.md`.

## 2026-05-28 — Design docs continued: landing, auth pages, dashboard

- Files created: `page-landing.md`, `page-auth.md`, `page-dashboard.md`
- Files modified: `arch-auth.md` (route boundary + rate limit table), `page-auth.md` (folded in 4 resolved questions), `page-dashboard.md` (folded in 2 resolved questions + 1 already-resolved removed)

### What changed and why

1. **Wrote `page-landing.md`** — public landing page at `/`.
   - 5-section layout: sticky nav → hero → 3-step how-it-works → real sample ticket → audience paragraph → final CTA → footer. ASCII wireframe.
   - Primary CTA is **"Browse tickets"**, not "Sign up" — anonymous catalog is gated behind nothing, lowest friction.
   - Sample ticket card is a real reviewed ticket (not a mock) and reuses the same `<TicketCard>` component used on `/tickets` and `/app/tickets`. Truth-first.
   - Nav adapts server-side based on Supabase session — logged-in users see "Open dashboard" instead of "Log in / Sign up" with no flash.
   - Fully mobile-responsive at 3 breakpoints. SSR for SEO.
   - Performance budget: LCP <1.5s, CLS <0.05, <200KB, ≤8 requests. Achievable because no third-party scripts (no analytics, chat, or cookie banner in v1).
   - Out of scope: testimonials, demo video, pricing, blog, alumni logos, waitlist, animations, dark mode, i18n, CMS.
   - 4 open questions: domain (`.dev` not purchased), Privacy/Terms legal copy, OG image, which seed ticket to feature.

2. **Wrote `page-auth.md`** — all seven auth routes as one page-design doc.
   - Routes covered: `/signup`, `/auth/verify-sent`, `/login`, `/auth/forgot-password`, `/auth/reset`, `/auth/verify`, `/auth/callback`.
   - Single `<AuthShell>` wrapper (logo + centered 400px card + helper links below).
   - Submit-flow diagram per page with success and specific error branches.
   - Security defaults baked in: vague failed-login wording, enumeration-resistant forgot-password response, `?redirect=` validated as same-origin, all pages `noindex,nofollow`.
   - Inline errors, never modal. One `<InlineError>` slot per form.
   - Show/hide password toggle on all password fields (full accessibility spec — focusable button, `aria-label` toggles state, `aria-pressed`, keyboard reachable).
   - Fully mobile-responsive (no mobile gate on auth flow).

3. **Resolved 4 open questions in `page-auth.md`**:
   - `/auth/verify-sent`: **promoted to a separate page** rather than a sub-section. Added to `arch-auth.md` route boundary too. Email passed via `?email=` query param; resend button has 60s cooldown.
   - Forgot-password rate limit: **4 per minute per email address** on top of the general per-IP auth-endpoint cap. Added as new row in `arch-auth.md` rate-limit table. Submit-flow diagram now shows the over-limit error path explicitly.
   - Show-password accessibility: full `<PasswordInput>` accessibility section added — focusable button with state-dependent `aria-label`, `aria-pressed`, Space/Enter activation.
   - Inline vs toast for "Password updated" success: **inline banner**. After `/auth/reset` redirects to `/login?reset=success`, login card renders a persistent banner above the form with `role="status"`. Survives refresh; clears on first successful login.

4. **Wrote `page-dashboard.md`** — the authenticated ticket feed at `/app/tickets`.
   - Two pages, one route component: `/app/tickets` (authenticated) and `/tickets` (public) share `<DashboardPage>` via a `mode` prop. Differences captured in a table.
   - 3-row layout: app header → stats row (v2) → list toolbar (filters + sort) → ticket list → load-more.
   - **MVP vs v2 cut is explicit** — v1 ships only Hide-completed toggle + sort + Load more. Stats row + 4 filter dropdowns + mobile bottom-sheet are v2. Same component tree; v2 drops in three components without restructuring.
   - All filter, sort, and pagination state in URL params. Deep-linkable filtered views.
   - Cursor-based pagination (not offset) — pipeline inserts new tickets continuously, offset would shift mid-scroll.
   - Stats query and ticket-list query are independent — stats failure doesn't blank the list.
   - First authenticated page that needed `<AppHeader>` (logo + username + Sign out menu). Used everywhere in `/app/*` except the workspace.

5. **Resolved 3 open questions in `page-dashboard.md`**:
   - `tickets.slug` column: **already explicit** in `file-routing.md`'s schema (with `ticket_slug_seq` auto-generating `TICK-NNN`). My open question was incorrect — removed.
   - Recommended sort algorithm: **defined a 6-component weighted score** — in-progress boost (+50), language match (+20), difficulty band match (+25) or adjacent (+10), variety bonus (+5 if type differs from last completed), recency tail (+1/week newer than 30 days, capped at +10). Current band derived from last 5 completions. Tie-break by `created_at DESC`. MVP behavior at zero completions: score collapses to "easy first, then newest" — a sensible day-one default that ships as-is.
   - Stats refresh cadence: **`router.refresh()` on `visibilitychange`, throttled to once per 30s**, plus natural refresh on Next.js back/forward and on workspace-back-after-passing-submit. No polling. No Supabase Realtime in v2 first cut.

### State at end of session

- **All ten design docs are now complete with zero open questions across the entire project:**
  1. `arch-overview.md`
  2. `mvp-scope.md`
  3. `arch-auth.md`
  4. `page-landing.md`
  5. `page-auth.md`
  6. `page-ticket-workspace.md`
  7. `page-dashboard.md`
  8. `file-routing.md`
  9. `frontend-execution.md`
  10. `backend-execution.md` (v2 banner)
- Plus pre-existing: `BACKLOGGED_PIPELINE.md`, `rules.md`, `ticket template.md`.
- No application code yet. The design pass is complete.
- Next session: MVP Step 1 — create the Supabase project, apply schema from `file-routing.md` + `profiles` table from `arch-auth.md`, configure verify/reset redirect URLs.


## 2026-05-29 — File explorer sidebar in coding space
- Files changed: frontend/components/shared/CodingSpace.tsx
- Added a 180px VS Code-style file tree panel between the problem panel and editor (code mode only). Parses all file paths (editable + supporting) into a folder/file tree with collapsible folders. Clicking a file opens it as a closeable tab at the top. Editable files start pre-opened; supporting files open on demand. Active file path now drives editor state instead of numeric index, enabling any file to be viewed.

## 2026-06-01 — Rewrite PRD/blueprint docs for the issuecode mined-challenge pipeline
- Files changed: BACKLOGGED_PIPELINE.md, file-routing.md, arch-overview.md, backend-execution.md, frontend-execution.md, mvp-scope.md, page-ticket-workspace.md, rules.md, blueprint-contradictions.md, arch-auth.md
- The design docs still described the retired synthetic-ticket pipeline (Gemini/ExplainThisRepo, tickets/ticket_files/scenarios/scenario_checks/test_cases/completed_tickets, Judge0, Sandpack grading, Playwright, FastAPI). Rewrote them to match the real implementation in `packages/` and the current Supabase schema. This was the doc-refresh follow-up flagged in the 2026-05-30 Stage-6 entry.
- Source of truth read directly: packages/validator/{discover,runner,validator,auto}.ts, packages/publisher/src/publish.ts, packages/grader/src/{server,grade,ensureImage,db,env,types}.ts, root package.json scripts, migrations/20260530_replace_tickets_with_challenges.sql, migrations/20260601_repoint_fks_to_better_auth.sql.
- New canonical model documented: repos → challenges → challenge_solutions / submissions; RED→GREEN Docker validation; GitHub-search discovery + auto-profiling (jest/mocha/vitest); difficulty derived from files+LOC; npm run auto/mine/spike/publish/grader; Hono grader endpoints (GET /files seed from broken_sha, POST /run no-record, POST /submit records + reveals reference_diff on pass); one Docker image per (repo, lockfile-hash) with node_modules baked in; --network=none, 60s timeout. file-routing.md is the canonical schema home.
- blueprint-contradictions.md kept as design history with a "superseded" banner (its tables/risks no longer exist). arch-auth.md given a "partially stale" banner: provider migrated to Better Auth, user_id/profiles.id now TEXT → public."user"(id), auth.uid() RLS dropped, no FastAPI, no completed_tickets, routes are /challenges; full rewrite deferred until the Better Auth integration settles.
- Not touched (out of stated scope — UI copy, not schema/pipeline): page-landing.md, page-auth.md, page-dashboard.md (still use "ticket" terminology).

## 2026-06-01 — Move design/PRD docs into docs/
- Files changed (git mv, history preserved): arch-overview.md, arch-auth.md, backend-execution.md, BACKLOGGED_PIPELINE.md, blueprint-contradictions.md, file-routing.md, frontend-execution.md, mvp-scope.md, page-ticket-workspace.md, page-landing.md, page-auth.md, page-dashboard.md, rules.md → all moved under docs/.
- Inter-doc relative links are unchanged (all docs moved together, same folder). CLAUDE.md stays at repo root (Claude Code reads it there); app_log/ and explain_out.md (retired artifact) left in place. No code references these doc paths; graphify-out/GRAPH_REPORT.md regenerates on next graphify run.

## 2026-06-01 — Restore user-scoped submission persistence under Better Auth
- Files changed: frontend/app/api/grade/submit/route.ts (new), frontend/lib/grader.ts, packages/grader/src/server.ts
- The Supabase→Better Auth migration broke grader submissions: the grader gated `run`/`submit` on a Supabase JWT (`userFromAuth` → anon client `getUser`) that Better Auth no longer issues, and `frontend/lib/grader.ts`'s `authHeaders()` returned `{}` — so the grader couldn't identify the user and `submissions` rows lost their `user_id`.
- New design (single writer; grader is now a pure stateless grading engine):
  - `packages/grader/src/server.ts`: removed `authClient`/`userFromAuth` and all Supabase-JWT auth; `run` now grades with no auth, no persistence, no diff. Removed the `submit` endpoint entirely (it used to write the `submissions` row + reveal the reference diff). Dropped now-unused imports (`createClient`, `admin`, `loadReferenceDiff`, `ANON_KEY`).
  - `frontend/app/api/grade/submit/route.ts` (new route handler): `getSessionUser()` (401 if anon) → calls the grader's `run` server-to-server → writes the `submissions` row via `createAdminClient()` with `user_id = session.user.id` → reads `challenge_solutions.reference_diff` on pass → returns `{...result, referenceDiff}`. Only writer of `submissions` → no double-write.
  - `frontend/lib/grader.ts`: deleted `authHeaders()`; `submitSolution` now POSTs same-origin to `/api/grade/submit` (carries the session cookie); `runTests` still hits the grader directly (NEXT_PUBLIC_GRADER_URL).
- Verified live: frontend `tsc --noEmit` clean; restarted grader picks up new code and `/run` no longer 401s (past-auth → 500 on bogus id); `/api/grade/submit` returns 401 unauthenticated; a `submissions` insert mirroring the route's exact payload lands with text `user_id` and satisfies the FK to `public."user"(id)` (temp user created + row read back + cleaned up).
- Not auto-verifiable here: a real authenticated submit through OAuth — auth is social-only (no programmatic login) and the `user` table is currently empty (0 users, 0 submissions). Remaining manual step: sign in via Google/GitHub, submit a challenge, confirm a `submissions` row with that user's id.

## 2026-06-02 — Pivot from mining pipeline to mock challenges + AI coaching
- Files changed: migrations/20260602_mock_challenges.sql (new), frontend/lib/{challenges,challenges-server,piston,feedback,reviews,admin-auth,challenge-schema}.ts, frontend/lib/supabase/database.types.ts, frontend/app/api/reviews/submit/route.ts (new), frontend/components/shared/{TicketDetail,CodingSpace,TicketCard,PersonaHeader}.tsx, frontend/components/dashboard/BrowsePage.tsx, frontend/components/landing/SampleTicketSection.tsx, frontend/app/(app|public) challenge pages, frontend/app/admin/** (new), .env.example, package.json. Deleted packages/{validator,publisher,grader}, frontend/lib/grader.ts, frontend/app/api/grade.
- What changed and why: Dropped the Docker RED→GREEN mining pipeline. Challenges are now hand/LLM-authored single-file bug scenarios framed as a stuck developer (intern→senior) asking for help; the user plays the mentor. Grading is lightweight: Piston (PISTON_URL) runs a generated test harness per language (py/js/ts), then Claude (ANTHROPIC_API_KEY) writes coaching feedback in a mentor voice. 3 attempts per user+challenge (reviews table). New admin UI (/admin/challenges) gated by profiles.role='admin' or ADMIN_EMAILS allowlist: paste LLM JSON → draft → approve/publish. DB migrated live (challenges reshaped, reviews table added, repos/submissions dropped). Seeded the average() example (published).
- Verified: frontend typecheck clean (tsc --noEmit exit 0); public /challenges and /challenges/[id] render the new persona ticket with no console errors.
- BLOCKER: public emkc.org Piston API became whitelist-only on 2026-02-15 — /execute returns 401. Grading needs a self-hosted Piston or an alternative (e.g. Judge0). PISTON_URL is configurable; harness logic is host-agnostic.

## 2026-06-02 — Piston endpoint hardening
- Files changed: migrations/20260602_rate_limits.sql (new), frontend/lib/rate-limit.ts (new), frontend/lib/challenges.ts, frontend/lib/piston.ts, frontend/app/api/run/route.ts, frontend/app/api/reviews/submit/route.ts, frontend/lib/supabase/database.types.ts
- Added Postgres-backed fixed-window rate limiter (5 req/60s per user) via new rate_limits table + atomic check_rate_limit RPC; works across Vercel serverless instances where in-memory counters would leak. Fails open on limiter error so grading is never blocked by a DB hiccup.
- Applied to POST /api/run (key run:<userId>) and POST /api/reviews/submit (key review:<userId>), returning 429 with retry-after seconds.
- Capped submitted code at 10KB (MAX_CODE_BYTES, Buffer.byteLength UTF-8) -> 413 before code reaches Piston; also tightened challengeId type check.
- Added 10s AbortController fetch timeout (pistonFetch) on both Piston HTTP calls (/runtimes, /execute) so a hung instance can't tie up the route; Piston's run_timeout already caps execution.
- Already in place (no change needed): Piston URL server-only (never exposed to client), language whitelist via LANG_MAP, frontend submit/review buttons disabled with spinner during in-flight requests.
- Migration applied to Supabase project qsechzxozitczvbebjao; regenerated database.types.ts.


## 2026-06-02 — Seeded 6 easy Python challenges
- Files changed: migrations/20260602_seed_python_easy.sql
- Hand-crafted 6 published Python/easy challenges + solutions inserted into Supabase:
  1. count_vowels — missing 'u' in vowel set
  2. is_palindrome — case-sensitive comparison bug
  3. find_max — IndexError on empty list
  4. fizzbuzz — wrong condition order (% 15 checked last, never reached)
  5. celsius_to_fahrenheit — operator precedence (C*9+32/5 vs C*9/5+32)
  6. sum_of_squares — squares the total instead of each element
- Challenge pipeline is now hand-authored (no Docker/validator); status='published' so they appear in browse immediately

## 2026-06-02 — Challenge generation agent (Workflow)
- Files changed: CLAUDE.md, CHALLENGE_SPEC.md (new), prompts/generate-easy.md (new), prompts/generate-medium.md (new), prompts/generate-hard.md (new), .claude/workflows/generate-challenge.js (new)
- Added a `generate-challenge` Workflow agent: 3 phases — resolve a domain UUID live from `domains` → generate a domain-grounded challenge JSON per CHALLENGE_SPEC.md + the matching difficulty template → insert into Supabase as status='draft' (challenges + challenge_solutions + challenge_domains). User reviews drafts in the admin portal.
- CHALLENGE_SPEC.md is the binding ruleset: domain-first (no LeetCode puzzles), difficulty = bug count (easy 1 / medium 2 / hard 3), personas from the fixed list (personas.ts), JSON shape matches parseChallengeJson (challenge-schema.ts), and test_cases follow the Piston grader's exact call/equality semantics (piston.ts: args spread positionally, 1e-9 numeric tolerance, strict booleans, Python returns lists, JS compares by JSON.stringify).
- Discovery: Workflow `args` does NOT propagate to background scriptPath runs (verified: two runs fell to defaults). Parameters are now set via the REQUEST block at the top of generate-challenge.js; the orchestrator edits it before invoking.
- Verified end-to-end: generated + inserted 3 drafts — Backend mask_email (eee34696), Backend paginate_results (65d2c382), Fintech apply_promo_code medium/2-bug (2bf3d87a). Locally simulated the Piston grader for the easy + medium ones: broken_code fails exactly the bug tests, solution_code passes all.

## 2026-06-03 — Challenge browse redesign + problem-type taxonomy
- Files changed: supabase migration `add_challenge_types`; frontend/lib/supabase/database.types.ts, frontend/lib/challenges.ts, frontend/lib/challenges-server.ts, frontend/components/dashboard/BrowsePage.tsx, frontend/components/shared/ChallengeRow.tsx (new), frontend/app/challenges/page.tsx, frontend/app/app/challenges/page.tsx, frontend/app/challenges/type/[slug]/page.tsx (new), frontend/app/app/challenges/type/[slug]/page.tsx (new), frontend/components/landing/SampleTicketSection.tsx
- What changed: Added `challenge_types` + `challenge_type_assignments` join (seeded "Bug Fix", backfilled all 27 challenges). Redesigned the challenges list to LeetCode-style rows showing only title + completion % (distinct solvers / total accounts), glowing green when the signed-in user has completed it. Two filters: Domain (in-place via ?domain= query param) and Problem Type (navigates to dedicated /challenges/type/[slug] route). Added shared loadBrowseChallenges/completionStats/getDomains/getChallengeTypes server helpers.
- Follow-ups: generate-challenge agent does not yet assign a default type to new drafts; no admin UI to (re)label problem types yet.

## 2026-06-03 — Fix Piston 502 (missing /piston data_directory)
- Files changed: piston/entrypoint.sh
- Piston crashed on Railway boot: "Config option data_directory failed validation: Directory /piston does not exist". The official compose creates /piston via a volume mount; on Railway the volume mounts elsewhere so /piston never existed and the API exited before binding (502 on all routes). entrypoint now `mkdir -p /piston/packages /piston/jobs` before launching the API.

## 2026-06-03 — Drop unused Java runtime from Piston (disk full)
- Files changed: piston/entrypoint.sh
- Runtime install failed with "No space left on device" during python extraction. Grader only uses python + javascript (ts runs on js runtime); Java 15 was unused and the largest package. Removed it from entrypoint installs.

## 2026-06-03 — Migrate Piston to Fly.io
- Files changed: piston/fly.toml (new)
- Railway cannot run Piston (unprivileged container + capped Hobby volume). Fly Firecracker microVMs supply a real kernel for isolate; volume mounted at /piston for data_directory + runtime persistence. PISTON_URL will repoint to the Fly app; no frontend code changes.

## 2026-06-03 — Fix Piston execution (chain base cgroup init) + node package name
- Files changed: piston/entrypoint.sh
- /execute returned empty 500 (connection dropped): our custom ENTRYPOINT bypassed the base image startup (/piston_api/src/docker-entrypoint.sh) which sets up the isolate cgroup v2 hierarchy and runs the API as the piston user. Rewrote entrypoint to background the runtime install and exec the base startup. Also fixed install language "javascript" -> "node" (Piston package name; installs as runtime "javascript").

## 2026-06-03 — Remount pure cgroup v2 for Piston on Fly
- Files changed: piston/entrypoint.sh
- Fly Machines boot hybrid cgroup v1+v2; Piston isolate needs pure v2 (base startup aborted "Combined cgroup v1+v2 mode is not supported", machine crash-looped). entrypoint now umounts /sys/fs/cgroup and remounts cgroup2 before handoff (root in Firecracker VM). Fallback if this fails: VPS with docker-compose privileged.

## 2026-06-04 — Interactive demo editor on landing page
- Files changed: frontend/components/landing/SampleTicketSection.tsx, frontend/components/landing/HeroSection.tsx, frontend/app/api/demo/run/route.ts
- Replaced static TicketCard in SampleTicketSection with a live CodeMirror editor running the average() Python demo via /api/demo/run. Hero section also has an inline editor. New public API route /api/demo/run runs the hardcoded challenge against Piston with IP-based rate limiting (no auth required).

## 2026-06-04 � SectorOrbit component
- Files changed: frontend/components/landing/SectorOrbit.tsx (new), frontend/components/landing/SectorOrbitSection.tsx (new), frontend/app/page.tsx, frontend/package.json
- Implemented design_handoff_sector_graph spec as native TSX component: 12 sector cards at varied polar positions around a pulsing center node, framer-motion spring entrance + float animation, CSS keyframes for particle rings, concentric ring SVG + dotted radial guides. Installed framer-motion@12.40.0. Used dynamic(ssr:false) in a 'use client' wrapper to avoid SSR floating-point hydration mismatches. Fonts mapped to existing Geist/Geist_Mono CSS vars. Slotted in as SectorOrbitSection between AudienceSection and FinalCTASection.

## 2026-06-04 — Sector orbit cards clickable with hover state
- Files changed: frontend/components/landing/SectorOrbit.tsx
- Added `slug?` field to Sector interface; mapped 6 sectors (fintech, ai-ml, frontend, backend, full-stack, logistics) to their domain slugs. Clicking navigates to /challenges?domain=<slug>. Hovering a linked card freezes its float animation (y/x → 0) and applies an orange glow border. Non-linked sectors (Big Tech, Healthcare, Transportation, Gov, Automotive, E-commerce) remain visually inert.

## 2026-06-04 — Challenge table layout redesign
- Files changed: frontend/lib/challenges.ts, frontend/lib/challenges-server.ts, frontend/components/shared/ChallengeRow.tsx, frontend/components/dashboard/BrowsePage.tsx
- Added  to ChallengeSummary; extended SUMMARY_COLUMNS to join challenge_type_assignments; redesigned ChallengeRow as a <tr> with Topic/Discipline/Language/Difficulty columns; BrowsePage now renders a bordered table with column headers

## 2026-06-04 — Admin: publish all drafts button
- Files changed: frontend/app/admin/challenges/actions.ts, frontend/app/admin/challenges/PublishAllDraftsButton.tsx, frontend/app/admin/challenges/page.tsx
- Added publishAllDrafts server action + confirm button in admin challenges table header that flips all status=draft challenges to published in one update.

## 2026-06-04 — Dashboard: admin-only draft review link
- Files changed: frontend/app/app/dashboard/page.tsx
- Added getAdminUser() check; admins see a "Review draft challenges" link to /admin/challenges?status=draft under the greeting.

## 2026-06-05 — Success animation on challenge completion
- Files changed: frontend/components/shared/CodingSpace.tsx, frontend/app/globals.css
- Added full-screen green glow + bouncy checkmark overlay when a challenge is solved. Triggered by showSuccess state set on first solved=true. SuccessOverlay is pointer-events-none so it doesn't block interaction. Animates out over 2.6s via CSS keyframes.

## 2026-06-05 — Post-completion recommendation modal
- Files changed: frontend/components/shared/CodingSpace.tsx, frontend/app/api/challenges/recommend/route.ts
- Added /api/challenges/recommend GET route: looks up current challenge domains, finds a random unpassed published challenge in the same sector, returns null if none.
- CodingSpace fetches recommendation when solved=true (skipped in isPublic mode). Modal appears at 2.7s (after success animation). Shows challenge title/difficulty/domain with Start challenge + Dashboard buttons. While fetch is in flight the modal shows a spinner.
