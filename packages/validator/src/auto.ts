/**
 * IssueCode — fully automated pipeline: discover → auto-profile → mine → validate.
 *
 *   node --experimental-strip-types packages/validator/src/auto.ts [K] [N] [minStars]
 *
 * K        = how many viable repos to validate (default 3)
 * N        = candidates to validate per repo (default 3)
 * minStars = minimum stars (default 500)
 *
 * No hand-written profiles, no manual cloning. Finds permissive JS/TS repos on
 * GitHub, detects how to build/test each, and runs the RED→GREEN miner — writing
 * verified challenges and a discovery report. Requires Docker running.
 */

import { writeFileSync } from 'node:fs';
import { searchRepos, isPermissive, prefilter, cloneRepo, detectProfile, type RepoMeta } from './discover.ts';
import { mineAndValidate, OUT_DIR, type MineSummary } from './runner.ts';

const K = Number(process.argv[2]) || 3;
const N = Number(process.argv[3]) || 3;
const MIN_STARS = Number(process.argv[4]) || 500;
const EXAMINE_CAP = 60; // how many search hits to inspect before giving up

function slug(fullName: string): string {
  return fullName.replace('/', '-').toLowerCase();
}

async function main(): Promise<void> {
  console.log(`\n=== IssueCode automated pipeline ===`);
  console.log(`target: ${K} repos × ${N} candidates, stars>${MIN_STARS}\n`);

  // --- Stage 1: discover ----------------------------------------------------
  console.log('searching GitHub (TypeScript + JavaScript) ...');
  const [ts, js] = await Promise.all([
    searchRepos('typescript', MIN_STARS, 50),
    searchRepos('javascript', MIN_STARS, 50),
  ]);
  // interleave so we don't exhaust one language first; dedupe by name
  const seen = new Set<string>();
  const merged: RepoMeta[] = [];
  for (let i = 0; i < Math.max(ts.length, js.length); i++) {
    for (const r of [ts[i], js[i]]) {
      if (r && !seen.has(r.fullName)) { seen.add(r.fullName); merged.push(r); }
    }
  }
  const permissive = merged.filter(isPermissive);
  console.log(`found ${merged.length} repos → ${permissive.length} permissive\n`);

  // --- Stage 1b: pre-filter + clone + auto-profile + mine -------------------
  const summaries: MineSummary[] = [];
  const skipped: { repo: string; reason: string }[] = [];
  let examined = 0;

  for (const meta of permissive) {
    if (summaries.length >= K || examined >= EXAMINE_CAP) break;
    examined++;

    const pre = await prefilter(meta);
    if (!pre.ok) { skipped.push({ repo: meta.fullName, reason: pre.reason }); continue; }

    console.log(`▶ ${meta.fullName}  ★${meta.stars}  ${meta.license.toUpperCase()}  (${pre.reason})`);
    let repoPath: string;
    try {
      process.stdout.write('  cloning ... ');
      repoPath = cloneRepo(meta);
      console.log('done');
    } catch (e: any) {
      console.log('clone failed');
      skipped.push({ repo: meta.fullName, reason: `clone failed: ${e.message?.slice(0, 80)}` });
      continue;
    }

    const det = detectProfile(repoPath, meta);
    if (!det) { console.log('  profile: unsupported layout — skip\n'); skipped.push({ repo: meta.fullName, reason: 'no detectable profile' }); continue; }
    console.log(`  profile: ${det.notes}`);

    try {
      const s = mineAndValidate(det.profile, slug(meta.fullName), 300, N);
      summaries.push(s);
      console.log(`  → ${s.valid}/${s.validated} valid\n`);
    } catch (e: any) {
      console.log(`  mining error: ${e.message?.slice(0, 120)}\n`);
      skipped.push({ repo: meta.fullName, reason: `mining error: ${e.message?.slice(0, 80)}` });
    }
  }

  // --- Report ---------------------------------------------------------------
  const totalValid = summaries.reduce((n, s) => n + s.valid, 0);
  console.log('=== summary ===');
  for (const s of summaries) console.log(`  ${s.repo.padEnd(34)} ${s.valid}/${s.validated} valid  (${s.candidates} candidates)`);
  console.log(`\nrepos validated: ${summaries.length} · verified challenges: ${totalValid}`);
  console.log(`examined ${examined} permissive repos · skipped ${skipped.length}`);

  const report = {
    params: { K, N, minStars: MIN_STARS },
    repos_validated: summaries.length,
    total_challenges: totalValid,
    summaries,
    skipped,
  };
  const reportPath = `${OUT_DIR}/discovery-report.json`;
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(`\nreport: packages/validator/out/discovery-report.json`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
