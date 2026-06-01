# backlogged — Auth Pages

## Overview

This doc covers the seven public-facing pages a user passes through to sign up, sign in, verify their email, or reset their password. The architecture for the underlying auth system — provider choice, session strategy, route boundaries, rate limits — lives in [arch-auth.md](arch-auth.md). This doc covers **what each page renders, what state it owns, what success and failure look like, and where each click sends the user.**

All seven routes are public (per [arch-auth.md](arch-auth.md)). All seven are mobile-responsive (unlike the workspace at [page-ticket-workspace.md](page-ticket-workspace.md)). All seven should be `noindex` — they are transactional, not content.

---

## Route Map

| Route | Purpose | Triggered from |
|---|---|---|
| `/signup` | Create a new account (email/password or GitHub OAuth) | Landing nav, hero CTA, `/login` "Don't have an account?" link |
| `/auth/verify-sent` | Post-signup "check your inbox" landing | Successful `/signup` submit |
| `/login` | Sign in (email/password or GitHub OAuth) | Landing nav, ticket card "Sign in to start", auth middleware redirect with `?redirect=` |
| `/auth/forgot-password` | Request a password reset email | `/login` "Forgot password?" link |
| `/auth/reset?token=...` | Set a new password using the emailed reset token | Password reset email |
| `/auth/verify?token=...` | Confirm a new account's email | Verification email |
| `/auth/callback` | OAuth completion handler (Supabase calls back here after GitHub) | GitHub OAuth flow, transparent — user never sees it |

Six of the seven render a visible page. `/auth/callback` is a thin handler that swaps the OAuth code for a session, then redirects.

---

## Shared Layout

All five visible pages use a single `<AuthShell>` wrapper. One centered card on a neutral background. No nav, no footer — these pages are focused.

```
┌────────────────────────────────────────────────────────────┐
│                                                            │
│                                                            │
│                      backlogged                            │  ← logo (links to /)
│                                                            │
│             ┌──────────────────────────────┐               │
│             │                              │               │
│             │   <page-specific content>    │               │  ← <AuthShell> card
│             │                              │               │
│             │                              │               │
│             └──────────────────────────────┘               │
│                                                            │
│             <page-specific helper links>                   │
│                                                            │
│                                                            │
└────────────────────────────────────────────────────────────┘
```

Card width: 400px on desktop, full-width with 24px padding on mobile (<640px). Logo above the card links back to `/`. Helper links (e.g. "Already have an account?") sit below the card, not inside it, so the card itself stays focused on a single action.

The same `<AuthShell>` renders every page in this doc. The only thing that changes is the card contents and the helper links below.

---

## `/signup`

### Card contents

```
   Create your account

   ┌──────────────────────────┐
   │ Email                    │
   └──────────────────────────┘
   ┌──────────────────────────┐
   │ Password           👁    │   ← show/hide toggle
   └──────────────────────────┘

   [ Create account ]

   ────────  or  ────────

   [ 🐙  Continue with GitHub ]

   By signing up you agree to our
   Terms and Privacy Policy.
```

### Fields

| Field | Type | Validation |
|---|---|---|
| Email | `email` | Standard format check (`/.+@.+\..+/`), trimmed, lowercased on submit |
| Password | `password` with show/hide | Minimum 8 characters. Show client-side hint as the user types. Server is authoritative. |

No display name, no username, no second-password-confirm field. Username is auto-generated (`user_<id-prefix>`) per [arch-auth.md](arch-auth.md). A confirmation password field doesn't actually reduce typos — show-password toggle does the same job with less friction.

### Submit flow

```
Click "Create account"
   │
   ▼
Client validation (email format, password length)
   │
   ▼
supabase.auth.signUp({ email, password, options: { emailRedirectTo: '/auth/verify' } })
   │
   ├─ success → redirect to /auth/verify-sent?email=<address>
   │
   ├─ email already exists → inline error: "An account with that email already exists. Sign in instead?"
   │                          ↳ link to /login with email pre-filled via ?email= query param
   │
   ├─ weak password → inline error: "Password must be at least 8 characters."
   │
   └─ rate-limited (429) → inline error: "Too many attempts. Try again in Xm."
```

### GitHub OAuth button

```
supabase.auth.signInWithOAuth({
  provider: 'github',
  options: { redirectTo: '/auth/callback?redirect=/app/tickets' }
})
```

GitHub bypasses the email-verification step (per [arch-auth.md](arch-auth.md) — the email is already verified by GitHub). On success, the user lands on `/app/tickets` directly. On denial, returns to `/signup` with an inline error: "GitHub sign-in was cancelled."

### Helper links below the card

```
Already have an account?  Log in
```

---

## `/auth/verify-sent`

A dedicated post-signup landing page. The user arrives here automatically after a successful email/password signup. The email address is passed through the redirect (`/auth/verify-sent?email=<address>`) so the page can render it.

### Card contents

```
   Check your email

   We sent a verification link to <email>.
   Click the link to finish creating your account.

   [ Resend email ]

   Used a wrong address?  Sign up again.
```

### Behavior

- The page is purely informational — no form submit, no auto-redirect.
- `Resend email` triggers `supabase.auth.resend({ type: 'signup', email })`. The button shows a 60-second cooldown after each click to prevent accidental double-sends.
- "Sign up again" is a helper link back to `/signup`.
- If the user opens this page directly without an `email` query param (e.g. they bookmarked it), the card reads "If you just signed up, check your email for a verification link." and the resend form takes an email input.

### Helper links below the card

```
Already verified?  Log in
```

---

## `/login`

### Card contents

```
   Welcome back

   ┌──────────────────────────┐
   │ Email                    │
   └──────────────────────────┘
   ┌──────────────────────────┐
   │ Password           👁    │
   └──────────────────────────┘

                   Forgot password?

   [ Log in ]

   ────────  or  ────────

   [ 🐙  Continue with GitHub ]
```

### Fields

Same shape as `/signup`. Email is pre-filled from `?email=` if present (handed off from a "user already exists" error on signup).

### Inline success banner

When the page is loaded with `?reset=success`, the login card renders a persistent banner above the form:

```
┌──────────────────────────────────────┐
│ ✓ Password updated. Sign in to       │
│   continue.                          │
└──────────────────────────────────────┘
```

The banner is part of the page render, not a toast — it survives a page refresh and is screen-reader announced via `role="status"`. It clears on first successful login or when the user navigates away from `/login`. The same banner slot is reused for any future post-action success states (e.g. "Email verified" if we later route verification through login).

### Submit flow

```
Click "Log in"
   │
   ▼
supabase.auth.signInWithPassword({ email, password })
   │
   ├─ success → redirect to ?redirect= param if present, else /app/tickets
   │
   ├─ invalid credentials → inline error: "Wrong email or password."
   │   (deliberately vague — don't reveal whether the email exists)
   │
   ├─ email not verified → inline error with action:
   │     "Verify your email to finish signing in. [ Resend verification ]"
   │     ↳ Resend button triggers supabase.auth.resend({ type: 'signup', email })
   │
   └─ rate-limited (429) → "Too many attempts. Try again in Xm."
```

### Helper links below the card

```
Don't have an account?  Sign up
```

### Redirect parameter

When auth middleware bounces an unauthenticated user from `/app/*`, it appends `?redirect=<original-path>` (per [arch-auth.md](arch-auth.md)). The login submit handler reads this and uses it as the post-login destination. Validate that `redirect` is a same-origin path before honoring it — never redirect to an arbitrary URL.

---

## `/auth/forgot-password`

### Card contents

```
   Reset your password

   Enter the email on your account and we'll
   send you a link to set a new password.

   ┌──────────────────────────┐
   │ Email                    │
   └──────────────────────────┘

   [ Send reset link ]
```

### Submit flow

```
Click "Send reset link"
   │
   ▼
Server-side rate-limit check:
  Per [arch-auth.md] — 4 requests per minute per email address,
  on top of the general auth-endpoint per-IP cap.
   │
   ├─ over-limit → inline error: "Too many reset requests. Try again in a moment."
   │
   ▼
supabase.auth.resetPasswordForEmail(email, {
  redirectTo: 'https://backlogged.dev/auth/reset'
})
   │
   ▼
ALWAYS show the same success screen on the under-limit path,
even if the email doesn't exist (prevents email enumeration).
The rate-limit error is the one case where the page surfaces a
distinct response — and it does so without revealing whether the
target email is registered.
   │
   ▼
Card swaps to:

   Check your email

   If an account exists for <email>,
   we sent a reset link to that address.

   [ Back to log in ]
```

### Helper links below the card

```
Remembered it?  Log in
```

---

## `/auth/reset?token=...`

The landing page for the reset link. Token is verified before the form is shown.

### Card contents — token valid

```
   Set a new password

   ┌──────────────────────────┐
   │ New password       👁    │
   └──────────────────────────┘
   ┌──────────────────────────┐
   │ Confirm new password  👁 │
   └──────────────────────────┘

   [ Update password ]
```

This is the one place where a confirm-password field is included — the user is changing a credential they can't see what they typed for, and the consequence of a typo is being locked out.

### Submit flow

```
Page mount
   │
   ▼
supabase.auth.exchangeCodeForSession(token)   // verifies the reset token
   │
   ├─ valid → render the form above
   │
   └─ invalid / expired → render the "token bad" card:
       "This link has expired or is invalid.
        [ Request a new reset link ]"
       → button goes to /auth/forgot-password
   │
   ▼
User submits matching passwords
   │
   ▼
supabase.auth.updateUser({ password })
   │
   ├─ success → redirect to /login?reset=success
   │            Login card renders a persistent inline banner above the form:
   │            "Password updated. Sign in to continue."
   │            Banner survives page refresh; dismisses on first successful login
   │            or when the user navigates away.
   │
   ├─ weak password → inline error
   │
   └─ mismatch (client-side) → inline error before submit fires
```

---

## `/auth/verify?token=...`

The landing page for the verification email. No form — the page does its work and shows the result.

### Card contents — verifying

```
   Verifying your email…

   [ spinner ]
```

### Card contents — success

```
   Email verified ✓

   You're all set. Welcome to backlogged.

   [ Continue to tickets → ]
```

The button redirects to `/app/tickets`. Auto-redirect after 2 seconds if the user doesn't click — they came from email and may not be expecting an action.

### Card contents — failure

```
   This link has expired

   Verification links expire after 24 hours.
   Resend a new one below.

   ┌──────────────────────────┐
   │ Email                    │
   └──────────────────────────┘

   [ Resend verification email ]
```

### Submit flow

```
Page mount
   │
   ▼
Read ?token= from URL
   │
   ▼
supabase.auth.verifyOtp({ token, type: 'signup' })
   │
   ├─ success → show success card, auto-redirect to /app/tickets after 2s
   │
   ├─ already verified → show success card immediately ("You're all set.")
   │
   └─ invalid / expired → show "expired" card with resend form
```

---

## `/auth/callback`

OAuth completion handler. **No visible content** — this page exists only to swap the OAuth code for a session and redirect. Shows the spinner from `<AuthShell>` for the < 1s it takes.

### Flow

```
GitHub redirects browser to /auth/callback?code=<oauth-code>&redirect=<orig>
   │
   ▼
Server component (Next.js route handler):
  supabase.auth.exchangeCodeForSession(code)
   │
   ├─ success → redirect to validated `redirect` query param,
   │            default /app/tickets
   │
   └─ failure → redirect to /login?error=oauth_failed
                Login page reads the error and shows toast:
                "Couldn't sign in with GitHub. Try again."
```

The user typically never sees this page — it's a sub-second handoff.

---

## Component Breakdown

```
<AuthShell>                          // shared layout: logo, centered card, helper-link slot
├── <AuthLogo>                       // links back to /
├── <AuthCard>                       // the centered card itself
│   ├── <AuthHeading>                // "Create your account", "Welcome back", etc.
│   ├── <AuthForm>                   // per-page; uses <AuthInput>, <PasswordInput>
│   ├── <AuthSubmitButton>           // primary CTA, handles its own loading state
│   ├── <AuthDivider>                // "── or ──" between email and OAuth
│   ├── <GitHubButton>               // shared OAuth button
│   └── <InlineError>                // single per-form error slot
└── <AuthHelperLinks>                // below the card

<PasswordInput>                      // text input with show/hide eye icon
<AuthInput>                          // styled <input>, label-above pattern
```

`<PasswordInput>`, `<AuthInput>`, `<GitHubButton>`, `<AuthSubmitButton>`, `<InlineError>`, and `<AuthShell>` are reused across every page in this doc. Six visible auth pages, one set of components.

### `<PasswordInput>` accessibility

The show/hide-password toggle is a real, focusable `<button type="button">` inside the input — not a div with an icon. It carries an `aria-label` that toggles between two states so a screen reader announces the current action:

```jsx
<button
  type="button"
  aria-label={visible ? "Hide password" : "Show password"}
  aria-pressed={visible}
  onClick={() => setVisible(v => !v)}
>
  {visible ? <EyeOffIcon /> : <EyeIcon />}
</button>
```

Notes:

- `aria-pressed` reflects the toggle state so assistive tech can announce "Show password, toggle button, pressed" once revealed.
- The button is keyboard-reachable (tab order matches visual order) and activates on Space/Enter.
- The underlying `<input>` `type` attribute is what actually toggles (`password` ↔ `text`). Form managers (browser autofill, password managers) keep working because the field is still a recognized input type at every moment.
- This component is shared across `/signup`, `/login`, and `/auth/reset` — accessibility wiring lives in one place.

---

## State Management

Minimal. Each page is essentially a form.

| State | Lives in | Persisted? |
|---|---|---|
| Form field values | `useState` per field (or React Hook Form if convenient) | No |
| Submit-in-flight boolean | `useState` per page | No |
| Inline error string | `useState` per page | No |
| Resend cooldown timer | `useState` + `useEffect` setInterval | No |
| Supabase session | Managed entirely by `@supabase/ssr` middleware (cookies) | Yes (httpOnly cookie, per [arch-auth.md](arch-auth.md)) |

No global store. No Zustand. No URL state beyond `?redirect=`, `?email=`, `?token=`, `?error=`.

---

## Error States

Common cross-page error rules:

| Error | UX |
|---|---|
| Network failure | Inline error: "Couldn't reach the server. Try again." Submit button returns to idle. |
| Rate-limited (429) | Inline error with countdown derived from `Retry-After` header. Submit button disabled until cooldown ends. Per [arch-auth.md](arch-auth.md): 10 attempts per 15 minutes per IP on auth endpoints. |
| Unexpected 5xx | Inline error: "Something went wrong. Try again in a moment." No partial state changes. |
| Invalid form (client-side) | Inline message under the offending field. Submit doesn't fire. |
| Token invalid / expired (verify, reset) | Card swaps to a recovery state (resend / request-new-link). No inline error needed because the whole card communicates the failure. |

Errors are **inline, never modal**. A modal interrupts; an inline message lets the user correct and move forward without a dismissal click.

A single `<InlineError>` slot per form — concatenate or replace, never stack multiple errors. The user reads one thing at a time.

---

## Success States and Redirect Logic

Where each successful action lands:

| Action | Destination |
|---|---|
| Signup (email/password) | `/auth/verify-sent?email=<address>` |
| Signup (GitHub OAuth) | `?redirect=` if present, else `/app/tickets` |
| Login (email/password) | `?redirect=` if present, else `/app/tickets` |
| Login (GitHub OAuth) | `?redirect=` if present, else `/app/tickets` |
| Forgot password (form submit) | Same page, card swaps to "Check your email" |
| Reset password (form submit) | `/login?reset=success` — login card renders a persistent inline banner above the form |
| Verify email | `/app/tickets` (auto-redirect after 2s on the success card) |
| OAuth callback | `?redirect=` if present, else `/app/tickets` |

`?redirect=` is **always validated** as a same-origin path before honoring. An external URL in `redirect` is rejected and falls back to the default destination.

---

## Mobile Behavior

All six visible pages are **fully mobile-responsive**.

| Viewport | Layout |
|---|---|
| ≥ 640px | 400px-wide card, centered. Logo above, helper links below. |
| < 640px | Card stretches to full viewport width with 24px side padding. Submit and OAuth buttons are full-width within the card. Show/hide password icon stays inside the input. |

There is no mobile gate on these pages. A phone visitor can sign up, sign in, and verify their email end-to-end. They will hit the desktop-only gate on the workspace (per [page-ticket-workspace.md](page-ticket-workspace.md)), but the auth flow itself does not block them.

---

## SEO and Indexing

Every page in this doc is transactional, not content. All six visible auth pages emit:

```html
<meta name="robots" content="noindex,nofollow" />
```

`/auth/callback` is a redirect-only handler and doesn't render meta tags at all.

No OG metadata on these pages. The landing page handles social sharing (see [page-landing.md](page-landing.md)).

---

## Key Rules

- One `<AuthShell>` wraps every visible auth page. Same logo position, same card shape, same width.
- One `<InlineError>` slot per form. Never modal.
- Show-password toggle on every password input. No confirm-password field except on `/auth/reset`.
- `?redirect=` is honored only when it's a same-origin path. Anything else falls back to `/app/tickets`.
- Failed login error wording is deliberately vague ("Wrong email or password") — never reveal whether an email exists.
- `/auth/forgot-password` always shows the same success card regardless of whether the email exists — prevents enumeration.
- All six visible pages are `noindex,nofollow`.
- GitHub OAuth users skip the entire verification flow. Email/password users must verify before login succeeds.

---

## Open Questions

None currently. Revisit during implementation if specifics surface that this doc didn't anticipate.
