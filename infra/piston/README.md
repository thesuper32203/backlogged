# Self-hosted Piston (code-execution for grading)

backlogged grades submissions by running a generated test harness on a Piston instance.
`frontend/lib/piston.ts` calls `GET {PISTON_URL}/runtimes` and `POST {PISTON_URL}/execute`.

## Start it (local dev)

Requires Docker (on Windows: Docker Desktop with the WSL2 backend — Piston needs
privileged mode for its sandbox).

```bash
cd infra/piston
docker compose up -d
./install-runtimes.sh        # run from WSL or Git Bash
```

Then in `frontend/.env.local`:

```
PISTON_URL=http://localhost:2000/api/v2
```

Restart `next dev` and grading works.

## Verify

```bash
curl http://localhost:2000/api/v2/runtimes      # should list python, node, typescript
```

## Production

`localhost` only works for local dev. Vercel functions need a publicly reachable
`PISTON_URL`, so host this on a Linux VPS / Fly.io / Railway with port 2000 exposed
over HTTPS, and set `PISTON_URL` in the Vercel project env.

**Security:** Piston has no built-in auth — anyone who can reach the URL can run
arbitrary code on that host. For a public instance, firewall it to your app's egress
or put it behind a reverse proxy with a shared-secret header. (If you add a secret,
ask for `PISTON_AUTH_TOKEN` support in `frontend/lib/piston.ts` — not wired up yet.)
