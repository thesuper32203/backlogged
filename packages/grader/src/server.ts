/**
 * IssueCode grader — HTTP service that runs user code against a challenge's real
 * test suite in Docker.
 *
 *   node --experimental-strip-types packages/grader/src/server.ts
 *
 * Must run on a Docker-capable host (not Vercel). The frontend reaches it via
 * NEXT_PUBLIC_GRADER_URL. Reads challenge_solutions / writes submissions with the
 * service-role key; the browser only ever sees the reference diff after a pass.
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from '@hono/node-server';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, ANON_KEY, GRADER_PORT, CORS_ORIGIN } from './env.ts';
import { admin, loadChallenge, loadReferenceDiff } from './db.ts';
import { grade } from './grade.ts';
import { git } from '../../validator/src/validator.ts';
import { cloneRepo } from '../../validator/src/discover.ts';

const authClient = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } });

async function userFromAuth(header?: string): Promise<{ id: string } | null> {
  if (!header?.startsWith('Bearer ')) return null;
  const { data } = await authClient.auth.getUser(header.slice(7));
  return data.user ? { id: data.user.id } : null;
}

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

// Iterative "run my tests" — grades but records nothing.
app.post('/api/challenges/:id/run', async (c) => {
  const user = await userFromAuth(c.req.header('Authorization'));
  if (!user) return c.json({ error: 'unauthorized' }, 401);
  const { files } = await c.req.json<{ files: Record<string, string> }>();
  try {
    const result = await grade(c.req.param('id'), files);
    return c.json(result);
  } catch (e: any) {
    return c.json({ error: e.message ?? 'grade failed' }, 500);
  }
});

// Final submit — grades, records a submission, and reveals the reference diff on pass.
app.post('/api/challenges/:id/submit', async (c) => {
  const user = await userFromAuth(c.req.header('Authorization'));
  if (!user) return c.json({ error: 'unauthorized' }, 401);
  const id = c.req.param('id');
  const { files } = await c.req.json<{ files: Record<string, string> }>();
  try {
    const result = await grade(id, files);
    await admin.from('submissions').insert({
      challenge_id: id,
      user_id: user.id,
      files,
      outcome: result.outcome,
      fixed_proof_tests: result.proofTests.filter((p) => p.passed).map((p) => p.title),
      failing_titles: result.newFailures,
      duration_ms: result.durationMs,
      runner_log_tail: result.log.slice(-2000),
    });
    const referenceDiff = result.outcome === 'passed' ? await loadReferenceDiff(id) : null;
    return c.json({ ...result, referenceDiff });
  } catch (e: any) {
    return c.json({ error: e.message ?? 'grade failed' }, 500);
  }
});

serve({ fetch: app.fetch, port: GRADER_PORT });
console.log(`issuecode grader listening on :${GRADER_PORT} (cors: ${CORS_ORIGIN})`);
