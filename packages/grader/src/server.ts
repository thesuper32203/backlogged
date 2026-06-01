/**
 * IssueCode grader — HTTP service that runs user code against a challenge's real
 * test suite in Docker.
 *
 *   node --experimental-strip-types packages/grader/src/server.ts
 *
 * Must run on a Docker-capable host (not Vercel). Stateless grading engine: runs
 * the repo's real test suite in Docker and returns per-proof-test results. It does
 * NOT touch the DB — the frontend reaches `run` directly via NEXT_PUBLIC_GRADER_URL,
 * while user-scoped `submit` goes through the Next.js route handler, which reads the
 * Better Auth session, calls `run` here, and writes the `submissions` row itself.
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { GRADER_PORT, CORS_ORIGIN } from './env.ts';
import { loadChallenge } from './db.ts';
import { grade } from './grade.ts';
import { git } from '../../validator/src/validator.ts';
import { cloneRepo } from '../../validator/src/discover.ts';

const app = new Hono();
app.use('*', cors({
  origin: CORS_ORIGIN,
  allowHeaders: ['Authorization', 'Content-Type'],
  allowMethods: ['GET', 'POST', 'OPTIONS'],
}));

app.get('/health', (c) => c.json({ ok: true }));

// Seed the editor with the broken-snapshot contents of a visible file.
app.get('/api/challenges/:id/files/:path{.+}', async (c) => {
  const id = c.req.param('id');
  const path = c.req.param('path');
  const ch = await loadChallenge(id);
  if (!ch.visible_files.includes(path)) return c.json({ error: 'not a visible file' }, 404);
  const repoPath = cloneRepo({ fullName: ch.repos.full_name, cloneUrl: ch.repos.clone_url } as any);
  const content = git(repoPath, ['show', `${ch.broken_sha}:${path}`]).toString();
  return c.text(content);
});

// Grade the user's files against the challenge's real test suite. Stateless: records
// nothing and never reveals the reference diff. Persistence + diff-reveal live in the
// Next.js `submit` route handler, which calls this endpoint server-side.
app.post('/api/challenges/:id/run', async (c) => {
  const { files } = await c.req.json<{ files: Record<string, string> }>();
  try {
    const result = await grade(c.req.param('id'), files);
    return c.json(result);
  } catch (e: any) {
    return c.json({ error: e.message ?? 'grade failed' }, 500);
  }
});

serve({ fetch: app.fetch, port: GRADER_PORT });
console.log(`issuecode grader listening on :${GRADER_PORT} (cors: ${CORS_ORIGIN})`);
