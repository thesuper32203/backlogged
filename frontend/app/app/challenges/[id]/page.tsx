import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TicketDetail, { type ChallengeDetailData } from "@/components/shared/TicketDetail";
import { challengeExcerpt, oneRepo, type Difficulty } from "@/lib/challenges";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AppChallengePage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: row }, { data: { user } }] = await Promise.all([
    supabase
      .from("challenges")
      .select("id, issue_title, issue_body, difficulty, pr_number, visible_files, proof_tests, repos(full_name, stars, language, license)")
      .eq("id", id)
      .single(),
    supabase.auth.getUser(),
  ]);

  if (!row) notFound();

  let username = "you";
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("username")
      .eq("id", user.id)
      .single();
    if (profile?.username) username = profile.username;
  }

  const repo = oneRepo(row.repos);
  const challenge: ChallengeDetailData = {
    id: row.id,
    title: row.issue_title,
    description: challengeExcerpt(row.issue_body),
    proofTests: (row.proof_tests as string[]) ?? [],
    difficulty: (row.difficulty ?? "easy") as Difficulty,
    repoFullName: repo?.full_name,
    repoUrl: repo?.full_name ? `https://github.com/${repo.full_name}` : undefined,
    repoStars: repo?.stars ?? undefined,
    language: repo?.language ?? undefined,
    license: repo?.license ?? undefined,
    prNumber: row.pr_number,
    files: ((row.visible_files as string[]) ?? []).map((p) => ({ name: p, locked: false })),
  };

  return <TicketDetail challenge={challenge} mode="auth" username={username} />;
}
