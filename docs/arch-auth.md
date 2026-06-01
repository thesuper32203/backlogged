# backlogged — Authentication Architecture

> **PARTIALLY STALE — auth provider is migrating to Better Auth (in progress).** The
> identity provider is moving from **Supabase Auth (JWT + FastAPI verification)** to
> **Better Auth**, and there is **no FastAPI** anymore — runtime grading is the Hono
> grader service ([backend-execution.md](backend-execution.md)), which verifies the
> user's session bearer token and uses the service-role key for user-scoped writes.
> Concrete schema impact already applied (`migrations/20260601_repoint_fks_to_better_auth.sql`):
> `profiles.id` and `submissions.user_id` are now **TEXT** referencing
> `public."user"(id)` (Better Auth), the old `auth.uid()` RLS policies were dropped, and
> authorization now lives in the app layer. There is **no `completed_tickets` table** —
> completion is derived from `submissions.outcome = 'passed'`. Product routes are
> `/challenges` and `/challenges/[id]` (the editor is **CodeMirror**, not Sandpack;
> grading is the Docker grader, not Playwright). The Supabase-Auth / JWT / FastAPI
> specifics below are retained as design history and will be rewritten once the Better
> Auth integration lands; do not treat them as current.

## Overview

backlogged uses Supabase Auth for identity, JWT for sessions, and a single `public.profiles` table for app-side user data. The product is browseable anonymously (marketing page + ticket list), but starting a ticket — opening the workspace, submitting code, or recording completion — requires a signed-in user.

This doc covers the provider choice, the user model, session handling, the protected-route boundary, and the admin model. The locked decisions from [arch-overview.md](arch-overview.md) are restated and expanded here, not re-debated.

---

## Provider Choice

The locked decision is **Supabase Auth**. The table below records the comparison that led to it, so a future contributor can see the reasoning rather than rerun the question.

| Provider | Pros for backlogged | Cons for backlogged |
|---|---|---|
| **Supabase Auth** (chosen) | Same project as the Postgres DB, single dashboard, single set of env vars. JWT verified by FastAPI with a shared secret. Email/password + GitHub OAuth out of the box. Generous free tier. RLS available if we ever want it. | Less polished pre-built UI than Clerk. Forces the project onto Supabase's Postgres (already chosen, so non-issue). |
| Clerk | Best-in-class drop-in React components, polished hosted UI, great DX. | Pricier at scale. Adds a third vendor (Clerk + Supabase + Vercel) and a second user store to keep in sync. |
| Auth0 | Mature, enterprise-grade, every protocol under the sun. | Overkill for a single-product MVP. Cost ramps fast past free tier. |
| NextAuth.js (self-hosted) | Full control, no vendor cost beyond DB. Lives inside the Next.js app. | We own password reset emails, email verification, session rotation, OAuth callbacks. All of that is rework that Supabase gives for free. |

**Confirm this decision before building the auth layer.** If the answer shifts to Clerk (only realistic alternative for this stack), the user model below changes — Clerk owns the user record and the `profiles` table holds a `clerk_user_id` instead of an FK to `auth.users`.

---

## User Model

Supabase manages identity in its own `auth.users` table (email, hashed password, last sign-in, OAuth identities, etc.). We do not touch that table directly. App-side user data lives in a separate `public.profiles` table linked by primary key.

```sql
CREATE TABLE public.profiles (
  id               UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username         TEXT UNIQUE NOT NULL,
  display_name     TEXT,
  avatar_url       TEXT,           -- populated from GitHub OAuth if present
  github_username  TEXT,           -- populated from GitHub OAuth if present
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### What lives where

| Field | Storage |
|---|---|
| Email | `auth.users.email` (Supabase) |
| Password hash | `auth.users.encrypted_password` (Supabase) |
| OAuth identity | `auth.identities` (Supabase) |
| Last sign-in | `auth.users.last_sign_in_at` (Supabase) |
| Display name, username, avatar, GitHub handle | `public.profiles` (our table) |
| Completed tickets | `public.completed_tickets` (see [file-routing.md](file-routing.md)) |
| Submissions | `public.submissions` (see [file-routing.md](file-routing.md)) |

A profile row is created the first time a user signs in. A Postgres trigger on `auth.users` insert copies the new `id` into `profiles` and **auto-generates the username** as `user_<first 8 chars of id>` (e.g. `user_a8f2d1c0`). The user can edit it later (post-MVP — a settings page is out of scope per [mvp-scope.md](mvp-scope.md)). The pipeline-fed tables (`submissions`, `completed_tickets`) reference `profiles.id` rather than `auth.users.id` directly, so app queries never cross the `auth` schema boundary.

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, avatar_url, github_username)
  VALUES (
    NEW.id,
    'user_' || substr(NEW.id::text, 1, 8),
    NEW.raw_user_meta_data ->> 'avatar_url',
    NEW.raw_user_meta_data ->> 'user_name'   -- populated by GitHub OAuth
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

---

## Session Strategy — JWT

Supabase Auth issues JWTs. We use them as-is.

```
User signs in
   │
   ▼
Supabase Auth returns:
   - access_token (short-lived JWT, ~1h)
   - refresh_token (long-lived, used to mint new access tokens)
   │
   ▼
@supabase/ssr stores both in httpOnly cookies
   │
   ▼
Next.js middleware reads the cookie on every request
   - Refreshes the access token transparently if expired
   - Passes the verified user to server components / route handlers
   │
   ▼
Client-side fetch() to FastAPI includes the access_token in
the Authorization header
   │
   ▼
FastAPI verifies the JWT signature with the Supabase JWT secret
   - No DB lookup required to authenticate
   - Decoded sub claim = auth.users.id = profiles.id
```

### Why JWT instead of server sessions

- Supabase Auth only emits JWTs — server sessions are not an option without bypassing Supabase entirely.
- The API server (FastAPI) is stateless. It verifies the JWT signature with a shared secret and reads `sub` for the user ID. No session store, no DB lookup per request.
- Token refresh is handled by `@supabase/ssr` in the Next.js middleware. The client never touches the refresh token directly.
- Cookies are `httpOnly`, `Secure`, `SameSite=Lax`. The access token never lives in `localStorage` or JS-readable cookies — the XSS surface is minimal.

### FastAPI verification sketch

```python
# Pseudocode — exact dependency to be defined when the API skeleton lands.

from jwt import decode, InvalidTokenError
from fastapi import Header, HTTPException

SUPABASE_JWT_SECRET = os.environ["SUPABASE_JWT_SECRET"]

def current_user_id(authorization: str = Header(...)) -> str:
    if not authorization.startswith("Bearer "):
        raise HTTPException(401, "Missing bearer token")
    token = authorization.removeprefix("Bearer ")
    try:
        claims = decode(token, SUPABASE_JWT_SECRET, algorithms=["HS256"], audience="authenticated")
    except InvalidTokenError:
        raise HTTPException(401, "Invalid token")
    return claims["sub"]
```

Every protected endpoint takes `user_id: str = Depends(current_user_id)`.

---

## Anonymous vs. Authenticated Browsing

The product is browseable without an account. Auth is forced at the moment the user tries to *do* something. This lowers signup friction — a visitor can see exactly what backlogged offers before being asked to commit an email address.

### Route boundary

| Route | Public | Auth required | Notes |
|---|---|---|---|
| `/` | ✅ | | Marketing page. |
| `/login`, `/signup`, `/auth/callback`, `/auth/verify`, `/auth/verify-sent`, `/auth/forgot-password`, `/auth/reset` | ✅ | | Auth flows themselves. `/auth/verify` is the landing page for the email-verification confirmation link. `/auth/verify-sent` is the post-signup "check your inbox" page. `/auth/forgot-password` is the form that triggers a reset email. `/auth/reset` is the landing page for the password-reset link. |
| `/tickets` | ✅ | | Public ticket browser. Shows title, difficulty, language. **No** "Completed" indicators (anonymous user has no completion state). The "Open" button on each card routes to `/login?redirect=/app/tickets/:id`. |
| `/tickets/:id` | ✅ | | Public read-only ticket detail (description, acceptance criteria, file list). No editor. CTA: "Sign in to start." |
| `/app/*` | | ✅ | Entire authenticated product surface. Next.js middleware redirects unauthenticated requests to `/login?redirect=<original-path>`. |
| `/app/tickets` | | ✅ | Authenticated ticket browser. Same data as `/tickets` plus per-user completion indicators and a "Hide completed" toggle. |
| `/app/tickets/:id` | | ✅ | Ticket workspace (editor + Sandpack + submit). |

### API boundary

| Endpoint | Public | Auth required | Notes |
|---|---|---|---|
| `GET /api/tickets` | ✅ | | List visible tickets. Anonymous response omits `completed_by_user` field. |
| `GET /api/tickets/:id` | ✅ | | Read ticket metadata + description. Does **not** return file contents. |
| `GET /api/tickets/:id/files` | | ✅ | Returns the file map per [file-routing.md](file-routing.md). Auth required because this exposes the working set. |
| `POST /api/tickets/:id/submit` | | ✅ | Grading + completion write. Auth required. |
| `GET /api/me` | | ✅ | Current user's profile + completed tickets count. |

Public endpoints get rate-limited by IP. Authenticated endpoints get rate-limited by `sub`. Tentative MVP defaults — revisit if real traffic shows abuse or false positives:

| Bucket | Limit | Reason |
|---|---|---|
| Public, by IP | 60 requests / minute | Catalog browsing is cheap; this is anti-scraping, not anti-DDoS. |
| Authenticated, by `sub` (general) | 120 requests / minute | Workspace UI fires multiple reads per page; leave headroom. |
| `POST /api/tickets/:id/submit`, by `sub` | 10 submissions / hour per ticket | Submission is expensive — Playwright headless run. Discourages spam-and-pray. |
| `POST /api/tickets/:id/submit`, by `sub` (global) | 60 submissions / hour | Cross-ticket cap for the same reason. |
| Auth endpoints (`/auth/*`, sign-in attempts) | 10 / 15 minutes per IP | Standard brute-force defense. |
| `/auth/forgot-password` (reset-email trigger) | 4 / minute per email address | Tighter cap on top of the general auth-endpoint limit. Prevents using the reset flow as a harassment vector against a specific account. |

Rate-limit state lives in Redis (small Fly.io VM, shared with Judge0 when that ships). For MVP, an in-memory implementation on the FastAPI process is acceptable; switch to Redis when there is more than one API instance.

---

## Admin Model

There is **no in-app admin role for MVP.**

The only "admin" surface in the product right now is the offline ingestion pipeline ([BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md)), which runs as a local CLI on the admin's machine. It writes to Postgres using the **Supabase service role key**, not a user account. The service role key bypasses RLS and is treated as a super-user credential — it lives in the admin's local `.env`, never in the Next.js or FastAPI environment, and never in client-side code.

### Why no `is_admin` flag yet

- The pipeline does not authenticate as a user; it uses the service role key directly.
- There is no admin UI in MVP (per [mvp-scope.md](mvp-scope.md)). Nothing in the running app needs to ask "is this user an admin?"
- Adding the flag now would mean writing code paths to enforce it, with no admin features to gate behind it.

### When this changes

When v2 introduces an admin UI (ticket review queue, user moderation, manual ticket authoring), we add `is_admin BOOLEAN NOT NULL DEFAULT FALSE` to `public.profiles` and check it in middleware on `/app/admin/*`. No schema migration is blocked by the current design.

---

## Auth-Specific Environment Variables

```env
# Public — used by Next.js client and server
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>

# Server-only — used by Next.js route handlers and FastAPI
SUPABASE_JWT_SECRET=<jwt-secret>      # for FastAPI signature verification
SUPABASE_SERVICE_ROLE_KEY=<srv-key>   # used by the pipeline only — never in the runtime app
```

The service role key must never reach the Next.js client bundle. The convention is to keep it out of any variable prefixed with `NEXT_PUBLIC_` and only reference it from the pipeline's local `.env`.

---

## Sign-up Flow

Email verification is **required** before a new user can sign in.

```
User submits /signup form
      │
      ▼
Supabase Auth creates auth.users row with email_confirmed_at = NULL
      │
      ▼
Supabase sends verification email
("Confirm your email to finish signing up — link expires in 24h")
      │
      ▼
User clicks the link → lands at /auth/verify
      │
      ▼
/auth/verify exchanges the token with Supabase
  ├─ On success: email_confirmed_at is set, user is redirected to /app/tickets
  └─ On failure or expired token: show resend-link CTA
      │
      ▼
Profile row already exists (trigger fired on the auth.users insert).
Username defaulted to user_<id-prefix>.
```

A user who tries to sign in before verifying gets a clear error and a "Resend verification email" option on the `/login` page. GitHub OAuth bypasses this step — GitHub has already verified the email.

## Password Reset Flow

The reset flow lives **in our app**, not on Supabase's hosted UI, so the visual identity stays consistent.

```
User on /login clicks "Forgot password" → /auth/forgot-password
      │
      ▼
Form submits email to Supabase Auth (resetPasswordForEmail)
      │
      ▼
Supabase emails a reset link pointing at /auth/reset?token=<...>
      │
      ▼
/auth/reset
  ├─ Validates the token with Supabase
  ├─ Shows a "set new password" form
  └─ On submit: Supabase updates the password, user lands at /login
```

Supabase configuration: the project's "Site URL" and "Redirect URLs" allowlist must include `https://<domain>/auth/reset` and `https://<domain>/auth/verify` in production, plus `http://localhost:3000/*` for local dev.

## Key Rules

- Email + password and **one** social provider (GitHub) in v1. No other OAuth providers, no magic links, no SSO.
- **Email verification is required for email/password signups.** GitHub OAuth users are pre-verified.
- The service role key is admin-equivalent. Treat it like a root password. Pipeline-only.
- Anonymous users can see the catalog but cannot see file contents, submit, or have completion state.
- FastAPI does **not** maintain its own user table. The single source of truth for identity is `auth.users` (Supabase); the single source of truth for app-side user data is `public.profiles`.
- JWT verification is the only auth path on the API server. Do not add session cookies, API keys, or per-request DB lookups for auth.
- Every authenticated endpoint enforces a per-user rate limit. Every public endpoint enforces a per-IP rate limit. See the table above for the MVP defaults.

---

## Out of Scope for MVP

- **Account deletion endpoint.** Users cannot delete their own accounts in v1. Will be needed for legal compliance (GDPR/CCPA-style requests) at some point — not blocking launch. Track as a v2 task. Until then, admin-initiated deletion via the Supabase dashboard is the only path.

## Open Questions

None currently. Revisit when the auth layer is implemented and surfaces specifics this doc didn't anticipate.
