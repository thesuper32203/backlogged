import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import BrowsePage from "@/components/dashboard/BrowsePage";
import type { Ticket, Difficulty } from "@/lib/mock-tickets";

export const metadata = {
  title: "Browse Tickets — backlogged",
  description: "Browse real engineering tickets from open-source codebases.",
};

export default async function PublicTicketsPage() {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("tickets")
    .select("slug, title, description, type, surface, difficulty, created_at, owner, repo_name, repo_url, repo_stars, ticket_files(file_path, editable)")
    .eq("surface", "frontend")
    .order("created_at", { ascending: false });

  const tickets: Ticket[] = (rows ?? []).map((row: {
    slug: string;
    title: string;
    description: string | null;
    type: string;
    surface: string;
    difficulty: string | null;
    created_at: string | null;
    owner: string | null;
    repo_name: string | null;
    repo_url: string | null;
    repo_stars: number | null;
    ticket_files: { file_path: string; editable: boolean }[];
  }) => ({
    slug: row.slug,
    difficulty: (row.difficulty ?? "easy") as Difficulty,
    type: row.type,
    surface: row.surface,
    title: row.title,
    excerpt: row.description ?? "",
    files: (row.ticket_files ?? []).map((f) => ({ name: f.file_path, locked: !f.editable })),
    completed: false,
    createdAt: row.created_at ?? new Date().toISOString(),
    owner: row.owner ?? undefined,
    repoName: row.repo_name ?? undefined,
    repoUrl: row.repo_url ?? undefined,
    repoStars: row.repo_stars ?? undefined,
  }));

  return (
    <Suspense>
      <BrowsePage mode="public" tickets={tickets} />
    </Suspense>
  );
}
