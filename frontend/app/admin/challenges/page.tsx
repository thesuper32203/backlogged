import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { LEVEL_LABEL, type PersonaLevel } from "@/lib/challenges";
import PublishAllDraftsButton from "./PublishAllDraftsButton";

interface Props {
  searchParams: Promise<{ status?: string }>;
}

const FILTERS = ["all", "draft", "approved", "published"] as const;

const STATUS_STYLE: Record<string, string> = {
  draft: "text-muted-foreground border-muted-foreground/40",
  approved: "text-sky-400 border-sky-500/40",
  published: "text-emerald-400 border-emerald-500/40",
};

export default async function AdminChallengesPage({ searchParams }: Props) {
  const { status } = await searchParams;
  const active = FILTERS.includes((status ?? "all") as (typeof FILTERS)[number])
    ? status ?? "all"
    : "all";

  const db = createAdminClient();
  let query = db
    .from("challenges")
    .select("id, title, language, difficulty, status, persona_name, persona_level, created_at")
    .order("created_at", { ascending: false });
  if (active !== "all") query = query.eq("status", active);

  const { data: rows } = await query;

  const { count: draftCount } = await db
    .from("challenges")
    .select("id", { count: "exact", head: true })
    .eq("status", "draft");

  return (
    <div>
      <div className="mb-6 flex items-center gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/admin/challenges" : `/admin/challenges?status=${f}`}
            className={`rounded px-3 py-1 font-mono text-xs transition-colors ${
              active === f
                ? "bg-card text-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {f}
          </Link>
        ))}
        <span className="ml-auto">
          <PublishAllDraftsButton count={draftCount ?? 0} />
        </span>
      </div>

      {!rows || rows.length === 0 ? (
        <p className="py-16 text-center font-mono text-sm text-muted-foreground">
          No challenges with this status.{" "}
          <Link href="/admin/challenges/new" className="text-orange underline underline-offset-2">
            Create one
          </Link>
          .
        </p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full border-collapse text-left">
            <thead className="bg-card font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Title</th>
                <th className="px-4 py-2.5 font-medium">Dev</th>
                <th className="px-4 py-2.5 font-medium">Lang</th>
                <th className="px-4 py-2.5 font-medium">Diff</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="font-mono text-xs">
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-border transition-colors hover:bg-card/50">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/challenges/${r.id}`}
                      className="font-sans text-sm text-foreground hover:text-orange"
                    >
                      {r.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {r.persona_name} · {LEVEL_LABEL[r.persona_level as PersonaLevel] ?? r.persona_level}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{r.language}</td>
                  <td className="px-4 py-3 text-muted-foreground">{r.difficulty}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 ${
                        STATUS_STYLE[r.status] ?? "text-muted-foreground border-border"
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
