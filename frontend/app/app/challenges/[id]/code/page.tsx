import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CodingSpace from "@/components/shared/CodingSpace";
import { challengeExcerpt, oneRepo, type Difficulty } from "@/lib/challenges";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CodingSpacePage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: row }, { data: { user } }] = await Promise.all([
    supabase
      .from("challenges")
      .select("id, issue_title, issue_body, difficulty, proof_tests, visible_files, repos(full_name, language)")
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
