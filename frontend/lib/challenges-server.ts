import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  asStringArray,
  challengeExcerpt,
  type ChallengeDetail,
  type ChallengeSummary,
  type Difficulty,
  type PersonaLevel,
  type TaxonomyRef,
} from "@/lib/challenges";

// Row → domain mappers shared by the browse/detail pages. Kept server-only so the
// Supabase client never leaks into a client bundle.

export const SUMMARY_COLUMNS =
  "id, title, description, difficulty, language, persona_name, persona_level, persona_channel, persona_message, created_at, challenge_domains(domains(name, slug))";

export const DETAIL_COLUMNS =
  "id, title, description, expected_behavior, acceptance_criteria, constraints, difficulty, language, file_name, broken_code, persona_name, persona_level, persona_channel, persona_message";

// Minimal shape of a row; the Supabase client returns these fields as `any`-ish unions.
type SummaryRow = {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  language: string;
  persona_name: string;
  persona_level: string;
  persona_channel: string;
  persona_message: string;
  created_at?: string;
  challenge_domains?: { domains: { name: string; slug: string } | null }[] | null;
};

type DetailRow = {
  id: string;
  title: string;
  description: string;
  difficulty: string;
  language: string;
  persona_name: string;
  persona_level: string;
  persona_channel: string;
  persona_message: string;
  expected_behavior: string;
  acceptance_criteria: unknown;
  constraints: unknown;
  file_name: string;
  broken_code: string;
};

function persona(row: SummaryRow | DetailRow) {
  return {
    name: row.persona_name,
    level: row.persona_level as PersonaLevel,
    channel: row.persona_channel,
    message: row.persona_message,
  };
}

function mapDomains(row: SummaryRow): TaxonomyRef[] {
  return (row.challenge_domains ?? [])
    .map((cd) => cd.domains)
    .filter((d): d is { name: string; slug: string } => d !== null);
}

export function mapSummary(
  row: SummaryRow,
  completed: boolean,
  completedCount: number,
  totalAccounts: number
): ChallengeSummary {
  return {
    id: row.id,
    title: row.title,
    excerpt: challengeExcerpt(row.description),
    difficulty: (row.difficulty ?? "easy") as Difficulty,
    language: row.language,
    persona: persona(row),
    completed,
    createdAt: row.created_at ?? new Date().toISOString(),
    completedCount,
    completionPct: totalAccounts > 0 ? completedCount / totalAccounts : 0,
    domains: mapDomains(row),
  };
}

export function mapDetail(row: DetailRow): ChallengeDetail {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    expectedBehavior: row.expected_behavior,
    acceptanceCriteria: asStringArray(row.acceptance_criteria),
    constraints: asStringArray(row.constraints),
    difficulty: (row.difficulty ?? "easy") as Difficulty,
    language: row.language,
    fileName: row.file_name,
    brokenCode: row.broken_code,
    persona: persona(row),
  };
}

/** Total registered accounts + distinct-solver count per challenge. */
async function completionStats() {
  const db = createAdminClient();
  const [{ count }, { data: passed }] = await Promise.all([
    db.from("user").select("*", { count: "exact", head: true }),
    db.from("reviews").select("challenge_id, user_id").eq("all_passed", true),
  ]);

  const solvers = new Map<string, Set<string>>();
  for (const r of passed ?? []) {
    let set = solvers.get(r.challenge_id);
    if (!set) solvers.set(r.challenge_id, (set = new Set()));
    set.add(r.user_id);
  }

  const counts = new Map<string, number>();
  for (const [id, set] of solvers) counts.set(id, set.size);

  return { totalAccounts: count ?? 0, counts };
}

export async function getDomains(): Promise<TaxonomyRef[]> {
  const { data } = await createAdminClient().from("domains").select("name, slug").order("name");
  return (data ?? []).map((d) => ({ name: d.name, slug: d.slug }));
}

export async function getChallengeTypes(): Promise<TaxonomyRef[]> {
  const { data } = await createAdminClient()
    .from("challenge_types")
    .select("name, slug")
    .order("name");
  return (data ?? []).map((t) => ({ name: t.name, slug: t.slug }));
}

/**
 * Load published challenges for the browse experience, mapped with completion
 * stats and domains. Pass `typeSlug` to restrict to a single problem type.
 * Returns null type when the slug is unknown.
 */
export async function loadBrowseChallenges(opts: {
  completedIds: Set<string>;
  typeSlug?: string;
}): Promise<{ challenges: ChallengeSummary[]; type: TaxonomyRef | null }> {
  const db = createAdminClient();

  let type: TaxonomyRef | null = null;
  let restrictIds: string[] | null = null;

  if (opts.typeSlug) {
    const { data: typeRow } = await db
      .from("challenge_types")
      .select("id, name, slug")
      .eq("slug", opts.typeSlug)
      .maybeSingle();
    if (!typeRow) return { challenges: [], type: null };
    type = { name: typeRow.name, slug: typeRow.slug };

    const { data: assigns } = await db
      .from("challenge_type_assignments")
      .select("challenge_id")
      .eq("type_id", typeRow.id);
    restrictIds = (assigns ?? []).map((a) => a.challenge_id);
    if (restrictIds.length === 0) return { challenges: [], type };
  }

  let query = db
    .from("challenges")
    .select(SUMMARY_COLUMNS)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  if (restrictIds) query = query.in("id", restrictIds);

  const [{ data: rows }, stats] = await Promise.all([query, completionStats()]);

  const challenges = ((rows ?? []) as SummaryRow[]).map((row) =>
    mapSummary(
      row,
      opts.completedIds.has(row.id),
      stats.counts.get(row.id) ?? 0,
      stats.totalAccounts
    )
  );

  return { challenges, type };
}

/** Challenge ids the given user has passed (empty set when no user). */
export async function completedIdsForUser(userId: string | undefined): Promise<Set<string>> {
  if (!userId) return new Set();
  const { data } = await createAdminClient()
    .from("reviews")
    .select("challenge_id")
    .eq("user_id", userId)
    .eq("all_passed", true);
  return new Set((data ?? []).map((r) => r.challenge_id));
}
