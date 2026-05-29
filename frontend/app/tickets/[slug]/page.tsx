import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TicketDetail, { type TicketDetailData } from "@/components/shared/TicketDetail";
import type { Difficulty } from "@/lib/mock-tickets";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function PublicTicketPage({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("tickets")
    .select("slug, title, description, acceptance_criteria, type, surface, difficulty, owner, repo_name, repo_url, repo_stars, explain_md, ticket_files(file_path, editable)")
    .ilike("slug", slug)
    .single();

  if (!row) notFound();

  const ticket: TicketDetailData = {
    slug: row.slug,
    title: row.title,
    description: row.description ?? "",
    acceptanceCriteria: row.acceptance_criteria ?? "",
    type: row.type,
    surface: row.surface,
    difficulty: (row.difficulty ?? "easy") as Difficulty,
    owner: row.owner ?? undefined,
    repoName: row.repo_name ?? undefined,
    repoUrl: row.repo_url ?? undefined,
    repoStars: row.repo_stars ?? undefined,
    explainMd: row.explain_md ?? "",
    files: (row.ticket_files ?? []).map((f: { file_path: string; editable: boolean }) => ({
      name: f.file_path,
      locked: !f.editable,
    })),
  };

  return <TicketDetail ticket={ticket} mode="public" />;
}
