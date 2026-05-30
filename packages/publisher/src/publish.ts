/**
 * IssueCode publisher — read mined challenge JSON and upsert into Supabase.
 *
 *   node --experimental-strip-types packages/publisher/src/publish.ts
 *
 * Reads packages/validator/out/challenge-*.json, re-derives each repo's profile
 * (detectProfile on a cached clone) and the maintainer reference diff, then upserts
 * repos / challenges / challenge_solutions with the Supabase SERVICE ROLE key
 * (bypasses RLS). The service key must live in .env / .env.local — never bundled.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { cloneRepo, detectProfile, type RepoMeta } from '../../validator/src/discover.ts';
import { git, type RepoProfile } from '../../validator/src/validator.ts';
import { OUT_DIR } from '../../validator/src/runner.ts';

for (const f of ['.env', '.env.local']) {
  try { process.loadEnvFile(f); } catch { /* optional */ }
}

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const GH_TOKEN = process.env.GITHUB_TOKEN;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) / SUPABASE_SERVICE_ROLE_KEY in .env(.local)');
  process.exit(1);
}

interface ChallengeJson {
  id: string;
  repo: string;
  license: string;
  issue_title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  visible_files: string[];
  tests: { path: string; kind: string }[];
  validation: {
    broken_sha: string;
    fix_sha: string;
    image: string;
    src_loc_changed: number;
    proof_tests: string[];
  };
  reference_diff?: string;
}

/** The auto-detected build/test config stored on repos.profile (RegExps as strings). */
function serializeProfile(p: RepoProfile) {
  return {
    image: p.image,
    installCmd: p.installCmd,
    buildCmd: p.buildCmd ?? null,
    testRunner: p.testRunner,
    reporter: p.reporter,
    srcPathRe: p.srcPathRe.source,
    testPathRe: p.testPathRe.source,
  };
}

async function fetchRepoMeta(fullName: string): Promise<RepoMeta> {
  const headers: Record<string, string> = {
    'User-Agent': 'issuecode-publisher',
    Accept: 'application/vnd.github+json',
  };
  if (GH_TOKEN) headers.Authorization = `Bearer ${GH_TOKEN}`;
  const res = await fetch(`https://api.github.com/repos/${fullName}`, { headers });
  if (!res.ok) throw new Error(`GitHub repo meta failed for ${fullName}: ${res.status} ${await res.text()}`);
  const r: any = await res.json();
  return {
    fullName: r.full_name,
    stars: r.stargazers_count ?? 0,
    language: r.language ?? 'JavaScript',
    license: (r.license?.spdx_id || '').toLowerCase(),
    defaultBranch: r.default_branch,
    cloneUrl: r.clone_url,
    sizeKb: r.size ?? 0,
  };
}

function prNumberFrom(id: string): number | null {
  const hash = id.split('#')[1] ?? '';
  return /^\d+$/.test(hash) ? Number(hash) : null;
}

async function main(): Promise<void> {
  const sb = createClient(SUPABASE_URL!, SERVICE_KEY!, { auth: { persistSession: false } });

  const files = readdirSync(OUT_DIR).filter((f) => f.startsWith('challenge-') && f.endsWith('.json'));
  const challenges = files.map((f) => JSON.parse(readFileSync(join(OUT_DIR, f), 'utf8')) as ChallengeJson);

  const byRepo = new Map<string, ChallengeJson[]>();
  for (const c of challenges) {
    if (!byRepo.has(c.repo)) byRepo.set(c.repo, []);
    byRepo.get(c.repo)!.push(c);
  }
  console.log(`read ${challenges.length} challenge(s) across ${byRepo.size} repo(s)\n`);

  let repoCount = 0;
  let challengeCount = 0;
  let skipped = 0;

  for (const [fullName, repoChallenges] of byRepo) {
    process.stdout.write(`▶ ${fullName} ... `);
    let meta: RepoMeta;
    let repoPath: string;
    try {
      meta = await fetchRepoMeta(fullName);
      repoPath = cloneRepo(meta); // reuses .cache/repos clone if present
    } catch (e: any) {
      console.log(`skip (${e.message?.slice(0, 80)})`);
      skipped += repoChallenges.length;
      continue;
    }

    const det = detectProfile(repoPath, meta);
    if (!det) {
      console.log('skip (no detectable profile)');
      skipped += repoChallenges.length;
      continue;
    }

    const { data: repo, error: repoErr } = await sb
      .from('repos')
      .upsert(
        {
          full_name: fullName,
          stars: meta.stars,
          language: meta.language,
          license: meta.license.toUpperCase(),
          default_branch: meta.defaultBranch,
          clone_url: meta.cloneUrl,
          size_kb: meta.sizeKb,
          profile: serializeProfile(det.profile),
        },
        { onConflict: 'full_name' },
      )
      .select('id')
      .single();
    if (repoErr) throw repoErr;
    repoCount++;

    for (const c of repoChallenges) {
      const referenceDiff =
        c.reference_diff ??
        git(repoPath, ['diff', c.validation.broken_sha, c.validation.fix_sha]).toString();

      const { data: ch, error: chErr } = await sb
        .from('challenges')
        .upsert(
          {
            repo_id: repo.id,
            pr_number: prNumberFrom(c.id),
            fix_sha: c.validation.fix_sha,
            broken_sha: c.validation.broken_sha,
            issue_title: c.issue_title,
            difficulty: c.difficulty,
            visible_files: c.visible_files,
            test_files: c.tests,
            proof_tests: c.validation.proof_tests,
            src_loc_changed: c.validation.src_loc_changed,
          },
          { onConflict: 'repo_id,fix_sha' },
        )
        .select('id')
        .single();
      if (chErr) throw chErr;

      const { error: solErr } = await sb
        .from('challenge_solutions')
        .upsert({ challenge_id: ch.id, reference_diff: referenceDiff }, { onConflict: 'challenge_id' });
      if (solErr) throw solErr;
      challengeCount++;
    }
    console.log(`ok (${repoChallenges.length} challenge(s))`);
  }

  console.log(`\n✓ ${repoCount} repos · ${challengeCount} challenges upserted${skipped ? ` · ${skipped} skipped` : ''}`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
