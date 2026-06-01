/**
 * IssueCode — Phase 0 validator spike.
 *
 * Proves the core invariant on ONE real bugfix commit, end to end:
 *
 *   1. Reconstruct the BROKEN snapshot = the fix commit's first parent (`<sha>^`).
 *   2. Split the commit diff into TEST hunks vs SOURCE hunks (by path).
 *   3. In a local Docker container:
 *        - backport the TEST hunks onto the broken snapshot (the new test often
 *          does not exist there — this is the §6.2 "test added in same PR" case),
 *        - run the selected test -> expect RED (fail),
 *        - apply the SOURCE hunks (the maintainer's fix),
 *        - run the selected test -> expect GREEN (pass).
 *   4. If RED->GREEN holds, emit a Challenge JSON.
 *
 * Runs with Node 22's built-in type stripping (no build step, no deps):
 *   node --experimental-strip-types packages/validator/src/spike.ts
 */

import { execFileSync, spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Project root, with a Windows-friendly drive path (C:/... not /C:/...). */
const ROOT = new URL('../../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

interface CaseSpec {
  repoName: string;        // "validatorjs/validator.js"
  repoPath: string;        // local clone on disk
  license: string;         // must be permissive
  fixSha: string;          // the commit that fixed the bug
  prNumber: number;
  issueTitle: string;
  issueBody: string;
  image: string;           // docker image, e.g. "node:22"
  installCmd: string;      // run once in the container
  testCmd: string;         // run for both RED and GREEN
  testPathspecs: string[]; // git pathspecs whose diff hunks are "test"
  srcPathspecs: string[];  // git pathspecs whose diff hunks are "source/fix"
}

// ---- The hand-picked Phase 0 case -------------------------------------------
const SPEC: CaseSpec = {
  repoName: 'validatorjs/validator.js',
  repoPath: new URL('../../../.cache/repos/validator.js', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'),
  license: 'MIT',
  fixSha: 'd457ecaf55b0f3d8bd379d82757425d0d13dd382',
  prNumber: 2616,
  issueTitle: 'isLength: incorrect length with Unicode variation selectors',
  issueBody:
    'isLength miscounts strings containing Unicode variation selectors (U+FE0E / U+FE0F). ' +
    'A lone selector should not be subtracted from the length; only a base char followed by ' +
    'a selector forms one presentation sequence.',
  image: 'node:22',
  // --legacy-peer-deps: many older repos have peer-dep conflicts (here rollup
  // 0.47 vs rollup-plugin-babel). Production: try strict, retry with this.
  installCmd: 'npm install --no-audit --no-fund --legacy-peer-deps --loglevel=error',
  testCmd: 'npx mocha --require @babel/register test/validators/isLength.test.js',
  testPathspecs: ['test/'],
  srcPathspecs: ['src/'],
};

function git(repoPath: string, args: string[]): Buffer {
  return execFileSync('git', ['-C', repoPath, ...args], { maxBuffer: 64 * 1024 * 1024 });
}

/** Forward-slash path that Docker Desktop accepts in `-v` (drive colon kept). */
function dockerPath(p: string): string {
  return p.replace(/\\/g, '/');
}

function buildContainerScript(spec: CaseSpec): string {
  // One container, install once. Files are placed by `docker cp` before start:
  //   /work    = broken snapshot      /tmp/patches = test.patch + src.patch
  // `set +e` around tests so a RED failure does not abort the script. We print
  // sentinels the host parses for exit codes.
  return [
    'set -e',
    'cd /work',
    'echo "::backport-test-hunks::"',
    'git apply /tmp/patches/test.patch',
    'echo "::install::"',
    spec.installCmd,
    'set +e',
    'echo "::run-red::"',
    spec.testCmd,
    'echo "__RED_EXIT__=$?"',
    'echo "::apply-fix::"',
    'git apply /tmp/patches/src.patch',
    'echo "::run-green::"',
    spec.testCmd,
    'echo "__GREEN_EXIT__=$?"',
  ].join('\n');
}

function dockerCp(from: string, to: string): void {
  const r = spawnSync('docker', ['cp', dockerPath(from), to], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`docker cp ${from} -> ${to} failed: ${r.stderr}`);
}

function parseExit(output: string, marker: string): number | null {
  const m = output.match(new RegExp(`${marker}=(\\d+)`));
  return m ? Number(m[1]) : null;
}

function main(): void {
  const spec = SPEC;
  console.log(`\n=== IssueCode Phase 0 validator ===`);
  console.log(`repo:   ${spec.repoName} (${spec.license})`);
  console.log(`fix:    ${spec.fixSha.slice(0, 10)}  PR #${spec.prNumber}`);

  const parentSha = git(spec.repoPath, ['rev-parse', `${spec.fixSha}^`]).toString().trim();
  console.log(`broken: ${parentSha.slice(0, 10)}  (parent of fix)\n`);

  // --- Stage 4: materialize the broken snapshot as plain files ---------------
  // Use dirs under the project's .cache (which Docker Desktop shares reliably)
  // rather than os.tmpdir() under AppData\Local\Temp (flaky to bind-mount).
  const work = join(ROOT, '.cache', 'work', `${spec.prNumber}`);
  const patches = join(ROOT, '.cache', 'patches', `${spec.prNumber}`);
  rmSync(work, { recursive: true, force: true });
  rmSync(patches, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  mkdirSync(patches, { recursive: true });
  try {
    const srcTree = join(work, 'src-tree');
    mkdirSync(srcTree, { recursive: true });
    // -c core.autocrlf=false: keep LF so patches apply on any host.
    // Pipe the tarball through tar's stdin with cwd set via the OS, so no
    // Windows "C:\" path ever reaches tar's arg parser (GNU tar would read the
    // drive letter as a remote host).
    const tarball = git(spec.repoPath, ['-c', 'core.autocrlf=false', 'archive', '--format=tar', parentSha]);
    const untar = spawnSync('tar', ['-xf', '-'], { cwd: srcTree, input: tarball, maxBuffer: 64 * 1024 * 1024 });
    if (untar.status !== 0) {
      throw new Error(`tar extract failed: ${untar.stderr?.toString() || untar.error}`);
    }
    const extracted = readdirSync(srcTree);
    if (!existsSync(join(srcTree, 'test', 'validators.test.js'))) {
      throw new Error(`snapshot extraction incomplete (top-level: ${extracted.join(', ')})`);
    }
    console.log(`snapshot extracted: ${extracted.length} top-level entries`);

    // --- Stage 6: split the diff into test hunks vs source hunks -------------
    const testPatch = git(spec.repoPath, ['diff', parentSha, spec.fixSha, '--', ...spec.testPathspecs]);
    const srcPatch = git(spec.repoPath, ['diff', parentSha, spec.fixSha, '--', ...spec.srcPathspecs]);
    writeFileSync(join(patches, 'test.patch'), testPatch);
    writeFileSync(join(patches, 'src.patch'), srcPatch);
    console.log(`split diff: ${testPatch.length}B test hunks, ${srcPatch.length}B source hunks`);

    // --- Stages 6+invariant: run RED -> GREEN in an isolated container -------
    // Files are copied in via `docker cp` (Docker API), not bind-mounted, to
    // avoid the WSL2 file-share showing a stale view of freshly-written dirs.
    const script = buildContainerScript(spec);
    const cname = `issuecode-${spec.prNumber}-${parentSha.slice(0, 8)}`;
    spawnSync('docker', ['rm', '-f', cname], { encoding: 'utf8' });
    console.log(`\nrunning sandbox (${spec.image}) ...\n`);

    const create = spawnSync(
      'docker',
      ['create', '--name', cname, '-w', '/work', spec.image, 'bash', '-c', script],
      { encoding: 'utf8' },
    );
    if (create.status !== 0) throw new Error(`docker create failed: ${create.stderr}`);

    let run: SpawnSyncReturns<string>;
    try {
      dockerCp(`${srcTree}/.`, `${cname}:/work`); // contents into existing /work
      dockerCp(patches, `${cname}:/tmp/patches`); // dir copied as /tmp/patches
      run = spawnSync('docker', ['start', '-a', cname], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    } finally {
      spawnSync('docker', ['rm', '-f', cname], { encoding: 'utf8' });
    }

    const out = (run.stdout || '') + (run.stderr || '');
    // Show a trimmed tail so the proof is visible without drowning in install logs.
    const tail = out.split('\n').filter((l) => !/^npm (warn|notice)/i.test(l)).slice(-40).join('\n');
    console.log(tail);

    const redExit = parseExit(out, '__RED_EXIT__');
    const greenExit = parseExit(out, '__GREEN_EXIT__');

    console.log(`\n--- result ---`);
    console.log(`RED   (broken, test should FAIL): exit=${redExit}  -> ${redExit !== 0 ? 'FAIL ✅' : 'PASS ❌'}`);
    console.log(`GREEN (fixed,  test should PASS): exit=${greenExit}  -> ${greenExit === 0 ? 'PASS ✅' : 'FAIL ❌'}`);

    const valid = redExit !== null && greenExit !== null && redExit !== 0 && greenExit === 0;
    if (!valid) {
      console.log(`\n❌ INVARIANT NOT PROVEN — would reject this candidate.`);
      process.exitCode = 1;
      return;
    }

    // --- Stage 7: emit the Challenge object ---------------------------------
    const challenge = {
      id: `${spec.repoName}#${spec.prNumber}`,
      repo: spec.repoName,
      license: spec.license,
      issue_title: spec.issueTitle,
      issue_body: spec.issueBody,
      difficulty: 'easy',
      visible_files: ['src/lib/isLength.js'],
      tests: [{ path: 'test/validators/isLength.test.js', kind: 'backported' }],
      reference_diff_bytes: srcPatch.length,
      validation: {
        broken_sha: parentSha,
        fix_sha: spec.fixSha,
        image: spec.image,
        red_exit: redExit,
        green_exit: greenExit,
      },
    };
    const outFile = new URL('../out/challenge.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
    mkdirSync(dockerPath(outFile).replace(/\/[^/]+$/, ''), { recursive: true });
    writeFileSync(outFile, JSON.stringify(challenge, null, 2));
    console.log(`\n✅ INVARIANT PROVEN. Challenge written to ${outFile}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
    rmSync(patches, { recursive: true, force: true });
  }
}

main();
