import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/session";
import TicketDetail, { type ChallengeDetailData } from "@/components/shared/TicketDetail";
import { challengeExcerpt, oneRepo, type Difficulty } from "@/lib/challenges";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AppChallengePage({ params }: Props) {
  const { id } = await params;
  const db = createAdminClient();

  const [{ data: row }, user] = await Promise.all([
    db
      .from("challenges")
      .select("id, issue_title, issue_body, difficulty, pr_number, visible_files, proof_tests, repos(full_name, stars, language, license)")
      .eq("id", id)
      .single(),
    getSessionUser(),
  ]);

  if (!row) notFound();

  const username = user?.name ?? "you";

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
