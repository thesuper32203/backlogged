/**
 * IssueCode — reusable mining + validation loop (no side effects on import).
 *
 * Used by both the manual CLI (mine.ts) and the automated orchestrator (auto.ts).
 * Given a RepoProfile, it mines bugfix candidates from the repo's local git
 * history and runs each through the RED→GREEN validator, writing a challenge
 * JSON for every verified one.
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { git, validate, type Candidate, type RepoProfile } from './validator.ts';

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
export const OUT_DIR = `${ROOT}packages/validator/out`;

/** Conventional-commit prefixes we keep (bug-ish); everything else is skipped. */
const KEEP_RE = /^fix(\(|:|!)/i;

interface MinedFile { path: string; status: string; }

function changedFiles(profile: RepoProfile, parent: string, sha: string): MinedFile[] {
  const out = git(profile.repoPath, ['diff', '--name-status', parent, sha]).toString().trim();
  if (!out) return [];
  return out.split('\n').map((line) => {
    const [status, ...rest] = line.split('\t');
    return { status: status[0], path: rest[rest.length - 1] };
  });
}

function srcLocChanged(profile: RepoProfile, parent: string, sha: string, srcFiles: string[]): number {
  const out = git(profile.repoPath, ['diff', '--numstat', parent, sha, '--', ...srcFiles]).toString().trim();
  if (!out) return 0;
  return out.split('\n').reduce((sum, line) => {
    const [add, del] = line.split('\t');
    return sum + (Number(add) || 0) + (Number(del) || 0);
  }, 0);
}

export function difficulty(srcFileCount: number, loc: number): 'easy' | 'medium' | 'hard' {
  const byFiles = srcFileCount <= 2 ? 'easy' : srcFileCount <= 5 ? 'medium' : 'hard';
  const byLoc = loc < 50 ? 'easy' : loc <= 200 ? 'medium' : 'hard';
  const rank = { easy: 0, medium: 1, hard: 2 } as const;
  return rank[byFiles] >= rank[byLoc] ? byFiles : byLoc;
}

/** Stages 1-3: mine bugfix candidates from git history. */
export function mineCandidates(profile: RepoProfile, scan: number): Candidate[] {
  const raw = git(profile.repoPath, [
    'log', '--no-merges', `-n${scan}`, '--format=%H%x00%P%x00%s',
  ]).toString().trim().split('\n');

  const candidates: Candidate[] = [];
  for (const line of raw) {
    const [sha, parents, subject] = line.split('\0');
    if (!KEEP_RE.test(subject)) continue;
    const parentList = parents.split(' ').filter(Boolean);
    if (parentList.length !== 1) continue;        // skip multi-parent (merges)
    const parentSha = parentList[0];

    const files = changedFiles(profile, parentSha, sha);
    // source = under src/ but NOT a test file (test globs can match src/x.test.ts)
    const srcFiles = files
      .filter((f) => profile.srcPathRe.test(f.path) && !profile.testPathRe.test(f.path))
      .map((f) => f.path);
    const testFiles = files
      .filter((f) => profile.testPathRe.test(f.path) && f.status !== 'D')
      .map((f) => f.path);
    if (srcFiles.length === 0 || testFiles.length === 0) continue;

    const prMatch = subject.match(/\(#(\d+)\)\s*$/);
    candidates.push({ profile, fixSha: sha, parentSha, prNumber: prMatch ? Number(prMatch[1]) : null, subject, srcFiles, testFiles });
  }
  return candidates;
}

export interface MineSummary {
  repo: string;
  scanned: number;
  candidates: number;
  validated: number;
  valid: number;
  challenges: string[];   // file paths written
}

/** Mine + validate up to `toValidate` candidates; write a challenge per pass. */
export function mineAndValidate(
  profile: RepoProfile,
  key: string,
  scan: number,
  toValidate: number,
  log: (s: string) => void = console.log,
): MineSummary {
  const candidates = mineCandidates(profile, scan);
  log(`scanned ${scan} commits → ${candidates.length} bugfix candidates (src+test touched)`);
  mkdirSync(OUT_DIR, { recursive: true });

  const summary: MineSummary = {
    repo: profile.repoName, scanned: scan, candidates: candidates.length,
    validated: 0, valid: 0, challenges: [],
  };

  for (const c of candidates.slice(0, toValidate)) {
    const label = `#${c.prNumber ?? '?'} ${c.subject.slice(0, 52)}`;
    process.stdout.write(`  • ${label.padEnd(58)} `);
    const r = validate(c);
    summary.validated++;
    console.log(r.valid ? `VALID ✅ (${r.fixed.length} test fixed)` : `reject (${r.reason})`);
    if (!r.valid) continue;

    summary.valid++;
    const loc = srcLocChanged(profile, c.parentSha, c.fixSha, c.srcFiles);
    const challenge = {
      id: `${profile.repoName}#${c.prNumber ?? c.fixSha.slice(0, 8)}`,
      repo: profile.repoName,
      license: profile.license,
      issue_title: c.subject,           // Phase 1.5: replace with real issue title via API
      difficulty: difficulty(c.srcFiles.length, loc),
      visible_files: c.srcFiles,
      tests: c.testFiles.map((p) => ({ path: p, kind: 'from-pr' })),
      validation: {
        broken_sha: c.parentSha, fix_sha: c.fixSha, image: profile.image,
        src_loc_changed: loc, proof_tests: r.fixed,
      },
      // Full maintainer diff — required by the publisher (-> challenge_solutions)
      // and the grader. Captured here so downstream never needs the local clone.
      reference_diff: git(profile.repoPath, ['diff', c.parentSha, c.fixSha]).toString(),
    };
    const file = `${OUT_DIR}/challenge-${key}-${c.prNumber ?? c.fixSha.slice(0, 8)}.json`;
    writeFileSync(file, JSON.stringify(challenge, null, 2));
    summary.challenges.push(file);
  }
  return summary;
}
