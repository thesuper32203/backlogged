import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/session";
import CodingSpace from "@/components/shared/CodingSpace";
import { challengeExcerpt, oneRepo, type Difficulty } from "@/lib/challenges";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CodingSpacePage({ params }: Props) {
  const { id } = await params;
  const db = createAdminClient();

  const [{ data: row }, user] = await Promise.all([
    db
      .from("challenges")
      .select("id, issue_title, issue_body, difficulty, proof_tests, visible_files, repos(full_name, language)")
      .eq("id", id)
      .single(),
    getSessionUser(),
  ]);

  if (!row) notFound();

  const username = user?.name ?? "you";

  const repo = oneRepo(row.repos);
  const files = ((row.visible_files as string[]) ?? []).map((p) => ({ path: p, editable: true }));

  return (
    <CodingSpace
      challengeId={row.id}
      title={row.issue_title}
      description={challengeExcerpt(row.issue_body)}
      proofTests={(row.proof_tests as string[]) ?? []}
      difficulty={(row.difficulty ?? "easy") as Difficulty}
      language={repo?.language ?? undefined}
      repoFullName={repo?.full_name}
      files={files}
      username={username}
    />
  );
}
