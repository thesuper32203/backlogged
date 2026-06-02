import "server-only";
import {
  asStringArray,
  challengeExcerpt,
  type ChallengeDetail,
  type ChallengeSummary,
  type Difficulty,
  type PersonaLevel,
} from "@/lib/challenges";

// Row → domain mappers shared by the browse/detail pages. Kept server-only so the
// Supabase client never leaks into a client bundle.

export const SUMMARY_COLUMNS =
  "id, title, description, difficulty, language, persona_name, persona_level, persona_channel, persona_message, created_at";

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
};

type DetailRow = SummaryRow & {
  expected_behavior: string;
  acceptance_criteria: unknown;
  constraints: unknown;
  file_name: string;
  broken_code: string;
};

function persona(row: SummaryRow) {
  return {
    name: row.persona_name,
    level: row.persona_level as PersonaLevel,
    channel: row.persona_channel,
    message: row.persona_message,
  };
}

export function mapSummary(row: SummaryRow, completed: boolean): ChallengeSummary {
  return {
    id: row.id,
    title: row.title,
    excerpt: challengeExcerpt(row.description),
    difficulty: (row.difficulty ?? "easy") as Difficulty,
    language: row.language,
    persona: persona(row),
    completed,
    createdAt: row.created_at ?? new Date().toISOString(),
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
