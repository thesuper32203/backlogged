/**
 * IssueCode — Stage 1 discovery + auto-profiling.
 *
 * Finds permissive JS/TS repos via the GitHub Search API (no auth needed for a
 * small run), clones them, and AUTO-DETECTS the RepoProfile the validator needs
 * — the config we previously hand-wrote per repo:
 *   - test runner + reporter   (from devDependencies)
 *   - node image               (from engines.node)
 *   - install command          (from lockfile / package manager)
 *   - whether a build is needed (by scanning how tests import code)
 *
 * Detection is heuristic; the RED→GREEN gate is the safety net — a wrong guess
 * just means the candidate fails validation, never a bad challenge.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { RepoProfile } from './validator.ts';

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
export const REPO_CACHE = `${ROOT}.cache/repos`;

/** SPDX ids we consider permissive enough to republish as challenges. */
const PERMISSIVE = new Set(['mit', 'apache-2.0', 'bsd-2-clause', 'bsd-3-clause', 'isc', '0bsd']);

export interface RepoMeta {
  fullName: string;
  stars: number;
  language: string;
  license: string;       // spdx id, lowercased
  defaultBranch: string;
  cloneUrl: string;
  sizeKb: number;        // repo size in KB (guards against multi-GB monorepos)
}

/** Skip repos bigger than this — giant repos (vscode, TypeScript) are slow to
 *  clone and have test setups too complex to auto-profile reliably. */
export const MAX_SIZE_KB = 80_000; // ~80 MB

/** Stage 1: GitHub repository search. One API request per language. Caps stars
 *  to avoid the mega-frameworks that dominate a plain stars-desc sort. */
export async function searchRepos(language: string, minStars: number, perPage = 50): Promise<RepoMeta[]> {
  const q = `stars:${minStars}..60000 language:${language} archived:false`;
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${perPage}`;
  const res = await fetch(url, { headers: { 'User-Agent': 'issuecode', Accept: 'application/vnd.github+json' } });
  if (!res.ok) throw new Error(`GitHub search failed: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return (data.items || []).map((r: any): RepoMeta => ({
    fullName: r.full_name,
    stars: r.stargazers_count,
    language: r.language,
    license: (r.license?.spdx_id || '').toLowerCase(),
    defaultBranch: r.default_branch,
    cloneUrl: r.clone_url,
    sizeKb: r.size || 0,
  }));
}

export function isPermissive(meta: RepoMeta): boolean {
  return PERMISSIVE.has(meta.license) && meta.sizeKb > 0 && meta.sizeKb <= MAX_SIZE_KB;
}

/**
 * Cheap pre-clone check via raw package.json (no API rate limit). Rejects
 * monorepos, repos without a root package.json, and unsupported runners — so we
 * don't waste a clone on them.
 */
export async function prefilter(meta: RepoMeta): Promise<{ ok: boolean; reason: string }> {
  const url = `https://raw.githubusercontent.com/${meta.fullName}/${meta.defaultBranch}/package.json`;
  const res = await fetch(url, { headers: { 'User-Agent': 'issuecode' } });
  if (!res.ok) return { ok: false, reason: `no root package.json (${res.status})` };
  let pkg: any;
  try { pkg = JSON.parse(await res.text()); } catch { return { ok: false, reason: 'unparseable package.json' }; }
  if (pkg.workspaces) return { ok: false, reason: 'monorepo (workspaces)' };
  if (!pkg.scripts?.test) return { ok: false, reason: 'no test script' };
  const run = detectRunner(pkg);
  if (!run) return { ok: false, reason: 'unsupported runner (need jest/mocha)' };
  return { ok: true, reason: run.reporter };
}

/** Shallow-ish clone into the cache (full history needed to checkout parents). */
export function cloneRepo(meta: RepoMeta): string {
  const dir = join(REPO_CACHE, meta.fullName.replace('/', '__'));
  if (existsSync(dir)) return dir;
  execFileSync('git', ['clone', '--quiet', meta.cloneUrl, dir], { stdio: 'ignore', maxBuffer: 64 * 1024 * 1024 });
  return dir;
}

function readJson(path: string): any | null {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}

function detectRunner(pkg: any): { runner: string; reporter: 'mocha' | 'jest' | 'vitest' } | null {
  const VITEST = { runner: 'npx vitest run', reporter: 'vitest' as const };
  const JEST = { runner: 'npx jest --coverage=false', reporter: 'jest' as const };
  const MOCHA = { runner: 'npx mocha --require @babel/register', reporter: 'mocha' as const };

  // The test script is the most reliable signal when a repo has several runners
  // in devDeps (e.g. migrating jest→vitest). Fall back to dependency presence.
  const testScript = pkg.scripts?.test || '';
  if (/\bvitest\b/.test(testScript)) return VITEST;
  if (/\bjest\b/.test(testScript)) return JEST;
  if (/\bmocha\b/.test(testScript)) return MOCHA;

  const deps = { ...(pkg.devDependencies || {}), ...(pkg.dependencies || {}) };
  if (deps.vitest) return VITEST;
  if (deps.jest) return JEST;
  if (deps.mocha) return MOCHA;
  // ava/uvu/node:test not yet supported by the validator's JSON parser.
  return null;
}

function pickNodeImage(enginesNode?: string): string {
  if (!enginesNode) return 'node:22';
  const m = enginesNode.match(/<\s*(=?)\s*(\d+)/);
  if (!m) return 'node:22';
  const max = m[1] === '=' ? Number(m[2]) : Number(m[2]) - 1;
  const v = [22, 20, 18, 16, 14].find((x) => x <= max);
  return v ? `node:${v}` : 'node:22';
}

function detectInstall(repoPath: string): string {
  if (existsSync(join(repoPath, 'pnpm-lock.yaml'))) return 'corepack enable && pnpm install';
  if (existsSync(join(repoPath, 'yarn.lock'))) return 'corepack enable && yarn install --ignore-engines || yarn install';
  return 'npm install --no-audit --no-fund --legacy-peer-deps --loglevel=error';
}

/** True if any test file imports a BUILT artifact (so a build is required). */
function detectNeedsBuild(repoPath: string, pkg: any, testFiles: string[]): boolean {
  if (!pkg.scripts?.build) return false;
  const main = (pkg.main || 'index.js').replace(/^\.\//, '');
  const mainBase = main.replace(/\.[cm]?jsx?$/, '');     // "dist/index"
  const pkgBare = (pkg.name || '').split('/').pop();
  // patterns that indicate importing compiled output rather than src/
  const builtRe = new RegExp(
    `(['"]\\.\\.?/(dist|lib|build|esm|cjs|umd)/|['"]\\.\\.?/${escapeRe(mainBase)}['"]|` +
    `['"]\\.\\.?/index['"]|['"]\\.\\.?/${escapeRe(pkgBare)}(\\.min)?\\.js)`,
  );
  for (const rel of testFiles.slice(0, 25)) {
    const src = safeRead(join(repoPath, rel));
    if (src && builtRe.test(src)) return true;
  }
  return false;
}

function escapeRe(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function safeRead(p: string): string | null { try { return readFileSync(p, 'utf8'); } catch { return null; } }

function listTracked(repoPath: string): string[] {
  return execFileSync('git', ['-C', repoPath, 'ls-files'], { maxBuffer: 64 * 1024 * 1024 })
    .toString().split('\n').filter(Boolean);
}

/**
 * Build a full RepoProfile from a cloned repo, or null if unsupported
 * (no recognized runner, or no src/test layout we understand).
 */
export function detectProfile(repoPath: string, meta: RepoMeta): { profile: RepoProfile; notes: string } | null {
  const pkg = readJson(join(repoPath, 'package.json'));
  if (!pkg) return null;

  const run = detectRunner(pkg);
  if (!run) return null;

  const files = listTracked(repoPath);
  const srcDir = ['src', 'lib'].find((d) => files.some((f) => f.startsWith(`${d}/`)));
  if (!srcDir) return null;
  const srcPathRe = new RegExp(`^${srcDir}/`);
  const testPathRe = /\.(test|spec)\.[jt]sx?$/;

  const testFiles = files.filter((f) => testPathRe.test(f));
  if (testFiles.length === 0) return null;

  const image = pickNodeImage(pkg.engines?.node);
  const installCmd = detectInstall(repoPath);
  const needsBuild = detectNeedsBuild(repoPath, pkg, testFiles);

  const profile: RepoProfile = {
    repoName: meta.fullName,
    repoPath,
    license: meta.license.toUpperCase(),
    image,
    installCmd,
    buildCmd: needsBuild ? 'npm run build' : undefined,
    testRunner: run.runner,
    reporter: run.reporter,
    testPathRe,
    srcPathRe,
  };
  const notes = `runner=${run.reporter} src=${srcDir}/ build=${needsBuild ? 'yes' : 'no'} image=${image}`;
  return { profile, notes };
}
