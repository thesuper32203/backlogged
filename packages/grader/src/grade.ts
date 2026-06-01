import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { git, dockerCp, between, failingTitles } from '../../validator/src/validator.ts';
import { ensureImage, ensureClone } from './ensureImage.ts';
import { loadChallenge } from './db.ts';
import type { ChallengeRow, GradeResult, Reporter } from './types.ts';

const BIGBUF = 64 * 1024 * 1024;
const GRADE_TIMEOUT_MS = 60_000;

/** How each runner writes a clean JSON report to a file (mirrors validator.buildScript). */
function reportToFile(testCmd: string, reporter: Reporter, out: string): string {
  if (reporter === 'jest') return `${testCmd} --json --outputFile=${out} >/tmp/run.err 2>&1`;
  if (reporter === 'vitest') return `${testCmd} --reporter=json --outputFile=${out} >/tmp/run.err 2>&1`;
  return `${testCmd} --reporter json > ${out} 2>/tmp/run.err`;
}

/** Single-run grade script: deps are already baked into the image, so we only
 *  (re)build if needed, run the test files once, and dump the JSON report. */
function gradeScript(testCmd: string, reporter: Reporter, buildCmd: string | null): string {
  const build = buildCmd ? `${buildCmd} >/tmp/build.log 2>&1` : 'true';
  return [
    'set +e',
    'cd /work',
    build,
    reportToFile(testCmd, reporter, '/tmp/out.json'),
    'echo "__EXIT__=$?"',
    'echo "::JSON_BEGIN::"; cat /tmp/out.json 2>/dev/null; echo "::JSON_END::"',
  ].join('\n');
}

/** Overlay = the user's edited source + the FIXED test files (so proof tests exist
 *  on the broken snapshot). Everything else stays at broken state inside the image. */
function buildOverlay(c: ChallengeRow, repoPath: string, files: Record<string, string>): string {
  const dir = join(tmpdir(), `issuecode-overlay-${randomUUID()}`);
  for (const [rel, content] of Object.entries(files)) {
    const p = join(dir, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, content);
  }
  for (const t of c.test_files) {
    const fixed = git(repoPath, ['show', `${c.fix_sha}:${t.path}`]);
    const p = join(dir, t.path);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, fixed);
  }
  return dir;
}

/**
 * Grade user-edited files against a challenge's real test suite in Docker.
 * Mirrors validator.validate(), but overlays the user's files instead of the
 * maintainer's src patch.
 */
export async function grade(challengeId: string, files: Record<string, string>): Promise<GradeResult> {
  const c = await loadChallenge(challengeId);
  const imageTag = await ensureImage(c);
  const repoPath = ensureClone(c);
  const p = c.repos.profile;

  const overlay = buildOverlay(c, repoPath, files);
  const testCmd = `${p.testRunner} ${c.test_files.map((t) => t.path).join(' ')}`;
  const script = gradeScript(testCmd, p.reporter, p.buildCmd);
  const cname = `issuecode-grade-${randomUUID().slice(0, 8)}`;

  spawnSync('docker', ['rm', '-f', cname], { encoding: 'utf8' });
  const create = spawnSync(
    'docker',
    ['create', '--name', cname, '-w', '/work', '--network=none', '--memory=2g', '--cpus=1.5', imageTag, 'bash', '-c', script],
    { encoding: 'utf8' },
  );
  if (create.status !== 0) {
    rmSync(overlay, { recursive: true, force: true });
    throw new Error(`docker create failed: ${create.stderr}`);
  }

  const start = Date.now();
  let run: SpawnSyncReturns<string>;
  try {
    dockerCp(`${overlay}/.`, `${cname}:/work`); // overlay user files + fixed tests onto baked /work
    run = spawnSync('docker', ['start', '-a', cname], { encoding: 'utf8', maxBuffer: BIGBUF, timeout: GRADE_TIMEOUT_MS });
  } finally {
    spawnSync('docker', ['rm', '-f', cname], { encoding: 'utf8' });
    rmSync(overlay, { recursive: true, force: true });
  }
  const durationMs = Date.now() - start;

  const out = (run.stdout || '') + (run.stderr || '');
  const log = out.split('\n').filter((l) => !/^npm (warn|notice|http)/i.test(l)).slice(-20).join('\n');

  const fails = failingTitles(between(out, '::JSON_BEGIN::', '::JSON_END::'), p.reporter);
  if (fails === null) {
    return {
      outcome: 'error',
      proofTests: c.proof_tests.map((t) => ({ title: t, passed: false })),
      newFailures: [],
      durationMs,
      log,
    };
  }

  const proofTests = c.proof_tests.map((t) => ({ title: t, passed: !fails.has(t) }));
  const newFailures = [...fails].filter((t) => !c.proof_tests.includes(t));
  const allProofPass = proofTests.every((pt) => pt.passed);
  const outcome: GradeResult['outcome'] = allProofPass && newFailures.length === 0 ? 'passed' : 'failed';
  return { outcome, proofTests, newFailures, durationMs, log };
}
