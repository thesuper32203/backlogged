import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { cloneRepo } from '../../validator/src/discover.ts';
import { git } from '../../validator/src/validator.ts';
import { admin } from './db.ts';
import type { ChallengeRow } from './types.ts';

const ROOT = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const BUILD_DIR = join(ROOT, 'build', 'repo-source');
const BIGBUF = 64 * 1024 * 1024;

const slug = (fullName: string) => fullName.replace('/', '-').toLowerCase();

/** Reuse the validator's clone cache (.cache/repos). cloneRepo only needs name + url. */
export function ensureClone(c: ChallengeRow): string {
  return cloneRepo({ fullName: c.repos.full_name, cloneUrl: c.repos.clone_url } as any);
}

function extractSnapshot(repoPath: string, sha: string, dest: string): void {
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  const tar = git(repoPath, ['-c', 'core.autocrlf=false', 'archive', '--format=tar', sha]);
  const untar = spawnSync('tar', ['-xf', '-'], { cwd: dest, input: tar, maxBuffer: BIGBUF });
  if (untar.status !== 0) throw new Error(`snapshot extract failed: ${untar.stderr}`);
}

function lockHash(dir: string): string {
  for (const f of ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml']) {
    const p = join(dir, f);
    if (existsSync(p)) return createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 12);
  }
  return 'nolock';
}

const imageExists = (tag: string) =>
  spawnSync('docker', ['image', 'inspect', tag], { encoding: 'utf8' }).status === 0;

/**
 * Build (once) and return the Docker image tag for a challenge's repo, keyed by
 * (repo, lockfile-hash). node_modules is baked in so per-grade overlay is cheap.
 * Lazy: only builds on the first grade for an uncached image.
 */
export async function ensureImage(c: ChallengeRow): Promise<string> {
  const repoPath = ensureClone(c);
  const dest = join(BUILD_DIR, slug(c.repos.full_name));
  extractSnapshot(repoPath, c.broken_sha, dest);
  const tag = `issuecode-${slug(c.repos.full_name)}:${lockHash(dest)}`;

  if (!imageExists(tag)) {
    const p = c.repos.profile;
    const dockerfile = [
      `FROM ${p.image}`,
      'WORKDIR /work',
      'COPY . /work/',
      `RUN ${p.installCmd}`,
      p.buildCmd ? `RUN ${p.buildCmd} || true` : 'RUN true',
    ].join('\n');
    const dockerfilePath = join(dest, 'Dockerfile.issuecode');
    writeFileSync(dockerfilePath, dockerfile);
    const build = spawnSync('docker', ['build', '-f', dockerfilePath, '-t', tag, dest], {
      encoding: 'utf8',
      maxBuffer: BIGBUF,
    });
    if (build.status !== 0) throw new Error(`docker build failed for ${tag}: ${(build.stderr || '').slice(-600)}`);
    // image_tag is per (repo, lockfile-hash) — record it on every challenge in the repo.
    await admin
      .from('challenges')
      .update({ image_tag: tag, image_built_at: new Date().toISOString() })
      .eq('repo_id', c.repo_id);
  }
  return tag;
}
