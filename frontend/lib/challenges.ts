export type Difficulty = "easy" | "medium" | "hard";

export interface ChallengeSummary {
  id: string;
  title: string;
  excerpt: string;
  difficulty: Difficulty;
  language?: string;
  repoFullName?: string;
  repoUrl?: string;
  repoStars?: number;
  files: { name: string; locked: boolean }[];
  completed: boolean;
  createdAt: string;
}

export interface RepoMini {
  full_name: string;
  stars: number | null;
  language: string | null;
  license?: string | null;
  default_branch?: string | null;
}

/** PostgREST embeds a many-to-one relation as an object, but the generated types
 *  widen it to an array — normalize to a single repo (or null). */
export function oneRepo(repos: unknown): RepoMini | null {
  if (!repos) return null;
  return (Array.isArray(repos) ? repos[0] : repos) as RepoMini;
}

export function challengeExcerpt(issueBody: string | null | undefined): string {
  const firstLine = (issueBody ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)[0];
  return firstLine ?? "Reproduce and fix the bug so the previously-failing tests pass.";
}

const SORT_DIFFICULTY: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

export function filterAndSort(
  items: ChallengeSummary[],
  opts: { hideCompleted: boolean; sort: string }
): ChallengeSummary[] {
  let result = [...items];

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
