export type Difficulty = "easy" | "medium" | "hard";

export interface Ticket {
  slug: string;
  difficulty: Difficulty;
  type: string;
  surface: string;
  title: string;
  excerpt: string;
  files: { name: string; locked: boolean }[];
  completed: boolean;
  createdAt: string;
  owner?: string;
  repoName?: string;
  repoUrl?: string;
  repoStars?: number;
}

const SORT_DIFFICULTY: Record<Difficulty, number> = { easy: 0, medium: 1, hard: 2 };

export function filterAndSort(
  tickets: Ticket[],
  opts: { hideCompleted: boolean; sort: string }
): Ticket[] {
  let result = [...tickets];

  if (opts.hideCompleted) {
    result = result.filter((t) => !t.completed);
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
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
  }

  return result;
}
