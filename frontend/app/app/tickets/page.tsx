import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import BrowsePage from "@/components/dashboard/BrowsePage";
import type { Ticket, Difficulty } from "@/lib/mock-tickets";

export const metadata = {
  title: "Tickets — backlogged",
  robots: { index: false, follow: false },
};

export default async function AppTicketsPage() {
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

  const [{ data: rows }, { data: completedRows }] = await Promise.all([
    supabase
      .from("tickets")
      .select("id, slug, title, description, type, surface, difficulty, created_at, owner, repo_name, repo_url, repo_stars, ticket_files(file_path, editable)")
      .eq("surface", "frontend")
      .order("created_at", { ascending: false }),
    user
      ? supabase.from("completed_tickets").select("ticket_id").eq("user_id", user.id)
      : Promise.resolve({ data: [] }),
  ]);

  const completedIds = new Set((completedRows ?? []).map((r: { ticket_id: string }) => r.ticket_id));

  const tickets: Ticket[] = (rows ?? []).map((row: {
    id: string;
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
    completed: completedIds.has(row.id),
    createdAt: row.created_at ?? new Date().toISOString(),
    owner: row.owner ?? undefined,
    repoName: row.repo_name ?? undefined,
    repoUrl: row.repo_url ?? undefined,
    repoStars: row.repo_stars ?? undefined,
  }));

  return (
    <Suspense>
      <BrowsePage mode="auth" username={username} tickets={tickets} />
    </Suspense>
  );
}
