import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SERVICE_KEY } from './env.ts';
import type { ChallengeRow } from './types.ts';

/** Service-role client — bypasses RLS. Reads challenge_solutions, writes submissions. */
export const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

export async function loadChallenge(id: string): Promise<ChallengeRow> {
  const { data, error } = await admin
    .from('challenges')
    .select(
      'id, repo_id, pr_number, fix_sha, broken_sha, issue_title, difficulty, ' +
        'visible_files, test_files, proof_tests, image_tag, ' +
        'repos(full_name, clone_url, default_branch, profile)',
    )
    .eq('id', id)
    .single();
  if (error || !data) throw new Error(`challenge ${id} not found: ${error?.message ?? 'no row'}`);
  // supabase types the to-one join as an object here; cast through unknown.
  return data as unknown as ChallengeRow;
}

export async function loadReferenceDiff(id: string): Promise<string | null> {
  const { data } = await admin
    .from('challenge_solutions')
    .select('reference_diff')
    .eq('challenge_id', id)
    .single();
  return data?.reference_diff ?? null;
}
