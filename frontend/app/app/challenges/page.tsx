import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import BrowsePage from "@/components/dashboard/BrowsePage";
import { challengeExcerpt, oneRepo, type ChallengeSummary, type Difficulty } from "@/lib/challenges";

export const metadata = {
  title: "Challenges — backlogged",
  robots: { index: false, follow: false },
};

export default async function AppChallengesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let username = "you";
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .single();
    if (profile?.username) username = profile.username;
  }

  const [{ data: rows }, { data: passed }] = await Promise.all([
    supabase
      .from("challenges")
      .select("id, issue_title, issue_body, difficulty, created_at, visible_files, repos(full_name, stars, language)")
      .eq("status", "published")
      .order("created_at", { ascending: false }),
    user
      ? supabase.from("submissions").select("challenge_id").eq("user_id", user.id).eq("outcome", "passed")
      : Promise.resolve({ data: [] as { challenge_id: string }[] }),
  ]);

  const completedIds = new Set((passed ?? []).map((r) => r.challenge_id));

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
      completed: completedIds.has(row.id),
      createdAt: row.created_at ?? new Date().toISOString(),
    };
  });

  return (
    <Suspense>
      <BrowsePage mode="auth" username={username} challenges={challenges} />
    </Suspense>
  );
}
