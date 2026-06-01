export type Reporter = 'mocha' | 'jest' | 'vitest';

/** repos.profile JSONB — the auto-detected build/test config (RegExps as strings). */
export interface StoredProfile {
  image: string;
  installCmd: string;
  buildCmd: string | null;
  testRunner: string;
  reporter: Reporter;
  srcPathRe: string;
  testPathRe: string;
}

/** A challenge row joined with its repo — everything the grader needs. */
export interface ChallengeRow {
  id: string;
  repo_id: string;
  pr_number: number | null;
  fix_sha: string;
  broken_sha: string;
  issue_title: string;
  difficulty: string;
  visible_files: string[];
  test_files: { path: string; kind: string }[];
  proof_tests: string[];
  image_tag: string | null;
  repos: {
    full_name: string;
    clone_url: string;
    default_branch: string;
    profile: StoredProfile;
  };
}

export interface GradeResult {
  outcome: 'passed' | 'failed' | 'error';
  proofTests: { title: string; passed: boolean }[];
  newFailures: string[]; // tests the user's edit broke (not part of the proof set)
  durationMs: number;
  log: string;
}
