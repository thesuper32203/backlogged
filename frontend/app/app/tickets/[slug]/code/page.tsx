import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CodingSpace from "@/components/shared/CodingSpace";
import type { Difficulty } from "@/lib/mock-tickets";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function CodingSpacePage({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();

  const [{ data: row }, { data: { user } }] = await Promise.all([
    supabase
      .from("tickets")
      .select(
        "slug, title, description, acceptance_criteria, type, surface, difficulty, ticket_files(file_path, editable, content)"
      )
      .ilike("slug", slug)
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

  const files = (row.ticket_files ?? []).map(
    (f: { file_path: string; editable: boolean; content: string | null }) => ({
      path: f.file_path,
      editable: f.editable,
      content: f.content ?? "",
    })
  );

  return (
    <CodingSpace
      slug={row.slug}
      title={row.title}
      description={row.description ?? ""}
      acceptanceCriteria={row.acceptance_criteria ?? ""}
      difficulty={(row.difficulty ?? "easy") as Difficulty}
      type={row.type}
      surface={row.surface}
      files={files}
      username={username}
    />
  );
}
