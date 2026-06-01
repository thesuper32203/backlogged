/**
 * IssueCode — manual miner CLI (hand-written profiles).
 *
 *   node --experimental-strip-types packages/validator/src/mine.ts [profile] [N]
 *
 * profile = repo key (validator | dayjs), default "validator".
 * N       = how many candidates to validate (default 6).
 *
 * For fully automated discovery + auto-profiling, see auto.ts.
 */

import { mineAndValidate } from './runner.ts';
import type { RepoProfile } from './validator.ts';

const ROOT = new URL('../../../', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const VALIDATOR_JS: RepoProfile = {
  repoName: 'validatorjs/validator.js',
  repoPath: `${ROOT}.cache/repos/validator.js`,
  license: 'MIT',
  image: 'node:22',
  installCmd: 'npm install --no-audit --no-fund --legacy-peer-deps --loglevel=error',
  buildCmd: 'npm run build',     // tests import built artifacts (../index, ../validator.js)
  testRunner: 'npx mocha --require @babel/register',
  reporter: 'mocha',
  testPathRe: /^test\/.*\.test\.js$/,
  srcPathRe: /^src\//,
};

const DAYJS: RepoProfile = {
  repoName: 'iamkun/dayjs',
  repoPath: `${ROOT}.cache/repos/dayjs`,
  license: 'MIT',
  image: 'node:22',
  installCmd: 'npm install --no-audit --no-fund --legacy-peer-deps --loglevel=error',
  testRunner: 'npx jest --coverage=false',  // tests import ../src; no build needed
  reporter: 'jest',
  testPathRe: /^test\/.*\.test\.js$/,
  srcPathRe: /^src\//,
};

const PROFILES: Record<string, RepoProfile> = { validator: VALIDATOR_JS, dayjs: DAYJS };

const key = PROFILES[process.argv[2]] ? process.argv[2] : 'validator';
const n = Number(process.argv[3] || process.argv[2]) || 6;

console.log(`\n=== IssueCode miner: ${PROFILES[key].repoName} ===`);
const s = mineAndValidate(PROFILES[key], key, 400, n);
console.log(`\nvalidated ${s.validated} → ${s.valid} valid challenges in packages/validator/out/`);
