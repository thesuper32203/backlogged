import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CodingSpace from "@/components/shared/CodingSpace";
import type { Difficulty } from "@/lib/mock-tickets";

function inferSandpackTemplate(files: { path: string }[]): string {
  const paths = files.map((f) => f.path.toLowerCase());
  const has = (ext: string) => paths.some((p) => p.endsWith(ext));

  if (has(".vue")) return "vue-ts";
  if (has(".svelte")) return "svelte";
  if (has(".tsx")) return "react-ts";
  if (has(".jsx")) return "react";

  const hasHtml = has(".html");
  const hasModuleScript = files.some((f) =>
    /import\s+.+\s+from\s+["']/.test(
      (f as { content?: string }).content ?? "",
    ),
  );

  if (has(".ts") && !hasHtml) return "vanilla-ts";
  if (hasHtml && !hasModuleScript) return "static";
  if (has(".js")) return hasModuleScript ? "vanilla" : "static";
  return "static";
}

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
        "slug, title, description, acceptance_criteria, type, surface, difficulty, codebase, ticket_files(file_path, editable)"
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

  const codebase = row.codebase as {
    files?: { path: string; content: string }[];
    template?: string;
  } | null;
  const codebaseFiles = codebase?.files ?? [];
  const template = codebase?.template ?? inferSandpackTemplate(codebaseFiles);

  const contentMap = new Map(codebaseFiles.map((f) => [f.path, f.content]));

  const files = (row.ticket_files ?? []).map(
    (f: { file_path: string; editable: boolean }) => ({
      path: f.file_path,
      editable: f.editable,
      content: contentMap.get(f.file_path) ?? "",
    })
  );

  const editorPaths = new Set(files.map((f: { path: string }) => f.path));
  const supportingFiles = codebaseFiles
    .filter((f) => !editorPaths.has(f.path))
    .map((f) => ({ path: f.path, content: f.content }));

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
      supportingFiles={supportingFiles}
      template={template}
      username={username}
    />
  );
}
