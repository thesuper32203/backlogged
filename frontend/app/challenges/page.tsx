import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import BrowsePage from "@/components/dashboard/BrowsePage";
import { challengeExcerpt, oneRepo, type ChallengeSummary, type Difficulty } from "@/lib/challenges";

export const metadata = {
  title: "Browse challenges — backlogged",
};

export default async function PublicChallengesPage() {
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("challenges")
    .select("id, issue_title, issue_body, difficulty, created_at, visible_files, repos(full_name, stars, language)")
    .eq("status", "published")
    .order("created_at", { ascending: false });

  const challenges: ChallengeSummary[] = (rows ?? []).map((row) => {
    const repo = oneRepo(row.repos);
    return {
      id: row.id,
      title: row.issue_title,
      excerpt: challengeExcerpt(row.issue_body),
      difficulty: (row.difficulty ?? "easy") as Difficulty,
      language: repo?.language ?? undefined,
      repoFullName: repo?.full_name,
      repoUrl: repo?.full_name ? `https://github.com/${repo.full_name}` : undefined,
      repoStars: repo?.stars ?? undefined,
      files: ((row.visible_files as string[]) ?? []).map((p) => ({ name: p, locked: false })),
      completed: false,
      createdAt: row.created_at ?? new Date().toISOString(),
    };
  });

  return (
    <Suspense>
      <BrowsePage mode="public" challenges={challenges} />
    </Suspense>
  );
}
