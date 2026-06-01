/**
 * IssueCode — reusable RED→GREEN validator.
 *
 * Extracted from the Phase 0 spike. Given a candidate (a repo + a fix commit +
 * how to run its tests), it reconstructs the broken snapshot, backports the
 * PR's test hunks, and proves the invariant inside an isolated Docker container:
 *
 *   broken + backported test  -> test FAILS (RED)
 *   broken + maintainer fix    -> test PASSES (GREEN)
 *
 * The miner (mine.ts) builds Candidates from git history and calls validate().
 */

import { execFileSync, spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Per-repo profile: how to install deps and run a single test file. */
export interface RepoProfile {
  repoName: string;       // "validatorjs/validator.js"
  repoPath: string;       // local clone on disk
  license: string;        // permissive only
  image: string;          // docker image, e.g. "node:22"
  installCmd: string;     // run once per container
  buildCmd?: string;      // optional: some tests import a BUILT artifact, not
                          // src/. If set, run before RED and re-run after the
                          // fix (so the fix reaches the built output) before GREEN.
  testRunner: string;     // prefix; test file paths are appended, e.g.
                          //   "npx mocha --require @babel/register"
  reporter: 'mocha' | 'jest' | 'vitest'; // how to emit + parse the JSON test report
  testPathRe: RegExp;     // which changed paths count as "test"
  srcPathRe: RegExp;      // which changed paths count as "source/fix"
}

/** One minable unit: a fix commit and the files it touched. */
export interface Candidate {
  profile: RepoProfile;
  fixSha: string;
  parentSha: string;
  prNumber: number | null;
  subject: string;
  srcFiles: string[];
  testFiles: string[];
}

export interface ValidationResult {
  valid: boolean;
  redExit: number | null;
  greenExit: number | null;
  fixed: string[];        // tests that FAILED in RED and PASS in GREEN (the proof)
  broke: string[];        // tests that PASSED in RED but FAIL in GREEN (fix regressions)
  reason?: string;        // why rejected, if not valid
  log: string;            // trimmed container output
}

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const BIGBUF = 64 * 1024 * 1024;

export function git(repoPath: string, args: string[]): Buffer {
  return execFileSync('git', ['-C', repoPath, ...args], { maxBuffer: BIGBUF });
}

/** Forward-slash path Docker Desktop accepts in cp/-v (drive colon kept). */
function dockerPath(p: string): string {
  return p.replace(/\\/g, '/');
}

export function dockerCp(from: string, to: string): void {
  const r = spawnSync('docker', ['cp', dockerPath(from), to], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`docker cp ${from} -> ${to} failed: ${r.stderr}`);
}

function buildScript(
  testCmd: string,
  installCmd: string,
  reporter: 'mocha' | 'jest' | 'vitest',
  buildCmd?: string,
): string {
  // Emit the JSON report into a FILE so npm/babel/runner noise on stdout can't
  // corrupt it. We compare the SET of failing test titles between RED and GREEN
  // rather than trusting whole-suite exit codes (design §7). Each runner has its
  // own way to write clean JSON to a path:
  const json = (out: string) => {
    if (reporter === 'jest') return `${testCmd} --json --outputFile=${out} >/tmp/run.err 2>&1`;
    if (reporter === 'vitest') return `${testCmd} --reporter=json --outputFile=${out} >/tmp/run.err 2>&1`;
    return `${testCmd} --reporter json > ${out} 2>/tmp/run.err`;
  };
  // Build is run before RED and again after the fix (some suites import the
  // built artifact, so the fix must be recompiled before GREEN). 2>&1 to run.err
  // keeps stdout clean for JSON.
  const build = buildCmd ? `${buildCmd} >/tmp/build.log 2>&1` : 'true';
  return [
    'set -e',
    'cd /work',
    'git apply --whitespace=nowarn /tmp/patches/test.patch',
    'echo "::install::"',
    installCmd,
    'set +e',
    build,
    json('/tmp/red.json'),
    'echo "__RED_EXIT__=$?"',
    'git apply --whitespace=nowarn /tmp/patches/src.patch',
    build,
    json('/tmp/green.json'),
    'echo "__GREEN_EXIT__=$?"',
    'echo "__SIZES__ red=$(wc -c </tmp/red.json) green=$(wc -c </tmp/green.json)"',
    'echo "::ERRTAIL_BEGIN::"; grep -m1 -E "Error|Cannot|fail" /tmp/run.err /tmp/build.log 2>/dev/null; echo "::ERRTAIL_END::"',
    'echo "::RED_JSON_BEGIN::"; cat /tmp/red.json 2>/dev/null; echo "::RED_JSON_END::"',
    'echo "::GREEN_JSON_BEGIN::"; cat /tmp/green.json 2>/dev/null; echo "::GREEN_JSON_END::"',
  ].join('\n');
}

export function parseExit(output: string, marker: string): number | null {
  const m = output.match(new RegExp(`${marker}=(\\d+)`));
  return m ? Number(m[1]) : null;
}

export function between(output: string, begin: string, end: string): string {
  const i = output.indexOf(begin);
  const j = output.indexOf(end);
  if (i < 0 || j < 0 || j < i) return '';
  return output.slice(i + begin.length, j).trim();
}

/** Failing test full-titles from a runner's JSON report; null if unparseable. */
export function failingTitles(jsonBlob: string, reporter: 'mocha' | 'jest' | 'vitest'): Set<string> | null {
  if (!jsonBlob) return null;
  try {
    const obj = JSON.parse(jsonBlob);
    if (reporter === 'jest' || reporter === 'vitest') {
      // jest AND vitest share this shape (verified): testResults[].assertionResults[]
      // with {fullName, status}. vitest's json reporter is jest-compatible.
      const titles: string[] = [];
      for (const file of obj.testResults || []) {
        for (const a of file.assertionResults || []) {
          if (a.status === 'failed') titles.push(a.fullName);
        }
      }
      return new Set(titles);
    }
    // mocha: { failures: [ {fullTitle} ] }
    return new Set<string>((obj.failures || []).map((f: { fullTitle: string }) => f.fullTitle));
  } catch {
    return null;
  }
}

/**
 * Run the full RED→GREEN proof for one candidate. Side-effect free except a
 * scratch dir under .cache/work that is cleaned up before returning.
 */
export function validate(c: Candidate): ValidationResult {
  const { profile } = c;
  const slug = `${c.prNumber ?? c.fixSha.slice(0, 8)}`;
  const work = join(ROOT, '.cache', 'work', slug);
  const patches = join(ROOT, '.cache', 'patches', slug);
  rmSync(work, { recursive: true, force: true });
  rmSync(patches, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  mkdirSync(patches, { recursive: true });

  try {
    // Stage 4: broken snapshot as plain files (pipe tar via stdin; never let a
    // C:\ path reach GNU tar's arg parser).
    const srcTree = join(work, 'src-tree');
    mkdirSync(srcTree, { recursive: true });
    const tarball = git(profile.repoPath, [
      '-c', 'core.autocrlf=false', 'archive', '--format=tar', c.parentSha,
    ]);
    const untar = spawnSync('tar', ['-xf', '-'], { cwd: srcTree, input: tarball, maxBuffer: BIGBUF });
    if (untar.status !== 0) {
      return reject(`tar extract failed: ${untar.stderr?.toString() || untar.error}`);
    }
    if (readdirSync(srcTree).length === 0) {
      return reject('snapshot extraction produced no files');
    }

    // Stage 6: split the diff by pathspec into test hunks vs source hunks.
    const testPatch = git(profile.repoPath, ['diff', c.parentSha, c.fixSha, '--', ...c.testFiles]);
    const srcPatch = git(profile.repoPath, ['diff', c.parentSha, c.fixSha, '--', ...c.srcFiles]);
    if (testPatch.length === 0) return reject('no test hunks in diff');
    if (srcPatch.length === 0) return reject('no source hunks in diff');
    writeFileSync(join(patches, 'test.patch'), testPatch);
    writeFileSync(join(patches, 'src.patch'), srcPatch);

    // Stage 6 + invariant: run RED→GREEN. Files delivered via docker cp (not
    // bind-mount); npm cache shared via a named volume to speed repeat installs.
    const testCmd = `${profile.testRunner} ${c.testFiles.join(' ')}`;
    const script = buildScript(testCmd, profile.installCmd, profile.reporter, profile.buildCmd);
    const cname = `issuecode-${slug}`;
    spawnSync('docker', ['rm', '-f', cname], { encoding: 'utf8' });

    const create = spawnSync('docker', [
      'create', '--name', cname, '-w', '/work',
      '--mount', 'source=issuecode-npm-cache,target=/root/.npm',
      profile.image, 'bash', '-c', script,
    ], { encoding: 'utf8' });
    if (create.status !== 0) return reject(`docker create failed: ${create.stderr}`);

    let run: SpawnSyncReturns<string>;
    try {
      dockerCp(`${srcTree}/.`, `${cname}:/work`);
      dockerCp(patches, `${cname}:/tmp/patches`);
      run = spawnSync('docker', ['start', '-a', cname], { encoding: 'utf8', maxBuffer: BIGBUF });
    } finally {
      spawnSync('docker', ['rm', '-f', cname], { encoding: 'utf8' });
    }

    const out = (run.stdout || '') + (run.stderr || '');
    const log = out.split('\n').filter((l) => !/^npm (warn|notice|http)/i.test(l)).slice(-12).join('\n');
    const redExit = parseExit(out, '__RED_EXIT__');
    const greenExit = parseExit(out, '__GREEN_EXIT__');

    if (redExit === null || greenExit === null) {
      return fail('install or apply failed (no test ran)', redExit, greenExit, log);
    }

    // Compare the SET of failing tests. Unrelated tests failing in BOTH runs
    // (common when the PR touches a monolithic shared test file) cancel out.
    const redFails = failingTitles(between(out, '::RED_JSON_BEGIN::', '::RED_JSON_END::'), profile.reporter);
    const greenFails = failingTitles(between(out, '::GREEN_JSON_BEGIN::', '::GREEN_JSON_END::'), profile.reporter);
    if (redFails === null || greenFails === null) {
      const sizes = out.match(/__SIZES__ red=(\d+) green=(\d+)/);
      const errtail = between(out, '::ERRTAIL_BEGIN::', '::ERRTAIL_END::');
      return fail('mocha produced no parseable JSON (suite/compile error)', redExit, greenExit,
        `sizes[${sizes?.[1] ?? '?'}/${sizes?.[2] ?? '?'}]\n${errtail}`);
    }

    const fixed = [...redFails].filter((t) => !greenFails.has(t)); // failed→passed
    const broke = [...greenFails].filter((t) => !redFails.has(t)); // passed→failed
    const valid = fixed.length > 0 && broke.length === 0;
    const reason = valid
      ? undefined
      : fixed.length === 0
        ? 'no test went RED→GREEN (fix did not flip any failing test)'
        : `fix introduced ${broke.length} new failure(s)`;
    return { valid, redExit, greenExit, fixed, broke, reason, log };
  } finally {
    rmSync(work, { recursive: true, force: true });
    rmSync(patches, { recursive: true, force: true });
  }

  function reject(reason: string): ValidationResult {
    return fail(reason, null, null, '');
  }
}

function fail(
  reason: string,
  redExit: number | null,
  greenExit: number | null,
  log: string,
): ValidationResult {
  return { valid: false, redExit, greenExit, fixed: [], broke: [], reason, log };
}
