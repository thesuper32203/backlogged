export type Difficulty = "easy" | "medium" | "hard";
export type PersonaLevel = "intern" | "junior" | "mid" | "senior";

export const MAX_REVIEWS = 3;

// Reject submitted code larger than this before it ever reaches Piston.
export const MAX_CODE_BYTES = 10 * 1024;

// Per-user grading throttle: at most RATE_LIMIT_MAX hits per RATE_LIMIT_WINDOW_SECONDS.
export const RATE_LIMIT_MAX = 5;
export const RATE_LIMIT_WINDOW_SECONDS = 60;

export const LEVEL_LABEL: Record<PersonaLevel, string> = {
  intern: "Intern",
  junior: "Junior Developer",
  mid: "Mid-level Developer",
  senior: "Senior Developer",
};

/** One machine check. `args` are spread into the challenge's entry_function. */
export interface TestCase {
  name: string;
  args: unknown[];
  expected: unknown;
}

/** Per-test outcome returned by the grader. */
export interface TestResult {
  name: string;
  passed: boolean;
  got?: string;
  expected?: string;
  args?: string[];
  error?: string;
}

export interface Persona {
  name: string;
  level: PersonaLevel;
  channel: string;
  message: string;
}

export interface TaxonomyRef {
  name: string;
  slug: string;
}

export interface ChallengeSummary {
  id: string;
  title: string;
  excerpt: string;
  difficulty: Difficulty;
  language: string;
  persona: Persona;
  completed: boolean;
  createdAt: string;
  /** Distinct users who have passed this challenge. */
  completedCount: number;
  /** completedCount / total registered accounts, 0..1. */
  completionPct: number;
  domains: TaxonomyRef[];
  types: TaxonomyRef[];
}

/** Everything the coding workspace needs. Excludes solution_code + test_cases (hidden). */
export interface ChallengeDetail {
  id: string;
  title: string;
  description: string;
  expectedBehavior: string;
  acceptanceCriteria: string[];
  constraints: string[];
  difficulty: Difficulty;
  language: string;
  fileName: string;
  brokenCode: string;
  persona: Persona;
}

export function challengeExcerpt(description: string | null | undefined): string {
  const firstLine = (description ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)[0];
  return firstLine ?? "Help this developer track down and fix the bug.";
}

/** Normalize a jsonb string[] column that may arrive as null or a non-array. */
export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

const SORT_DIFFICULTY: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

export function filterAndSort(
  items: ChallengeSummary[],
  opts: { hideCompleted: boolean; sort: string; domain?: string; language?: string }
): ChallengeSummary[] {
  let result = [...items];

  if (opts.domain) {
    result = result.filter((c) => c.domains.some((d) => d.slug === opts.domain));
  }

  if (opts.language) {
    result = result.filter((c) => c.language === opts.language);
  }

  if (opts.hideCompleted) {
    result = result.filter((c) => !c.completed);
  }

  switch (opts.sort) {
    case "easiest":
      result.sort(
        (a, b) =>
          SORT_DIFFICULTY[a.difficulty] - SORT_DIFFICULTY[b.difficulty] ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case "hardest":
      result.sort(
        (a, b) =>
          SORT_DIFFICULTY[b.difficulty] - SORT_DIFFICULTY[a.difficulty] ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case "newest":
    default:
      result.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  return result;
}
