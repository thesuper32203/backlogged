import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Difficulty } from "@/lib/challenges";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return Response.json(null, { status: 401 });

  const challengeId = req.nextUrl.searchParams.get("challengeId");
  if (!challengeId) return Response.json(null, { status: 400 });

  const db = createAdminClient();

  // Find the domains of the current challenge
  const { data: domainLinks } = await db
    .from("challenge_domains")
    .select("domain_id, domains(id, name, slug)")
    .eq("challenge_id", challengeId);

  const domains = (domainLinks ?? [])
    .map((d) => d.domains as { id: string; name: string; slug: string } | null)
    .filter((d): d is { id: string; name: string; slug: string } => d !== null);

  if (domains.length === 0) return Response.json(null);

  // Challenges the user has already passed
  const { data: passed } = await db
    .from("reviews")
    .select("challenge_id")
    .eq("user_id", user.id)
    .eq("all_passed", true);

  const doneIds = new Set((passed ?? []).map((r) => r.challenge_id));
  doneIds.add(challengeId);

  // All challenges in the same domains
  const domainIds = domains.map((d) => d.id);
  const { data: sameDomain } = await db
    .from("challenge_domains")
    .select("challenge_id")
    .in("domain_id", domainIds);

  const candidates = [
    ...new Set((sameDomain ?? []).map((r) => r.challenge_id).filter((id) => !doneIds.has(id))),
  ];

  if (candidates.length === 0) return Response.json(null);

  // Pick randomly among candidates, but only published ones
  const { data: rows } = await db
    .from("challenges")
    .select("id, title, difficulty")
    .in("id", candidates)
    .eq("status", "published");

  if (!rows || rows.length === 0) return Response.json(null);

  const pick = rows[Math.floor(Math.random() * rows.length)] as {
    id: string;
    title: string;
    difficulty: Difficulty;
  };

  return Response.json({
    id: pick.id,
    title: pick.title,
    difficulty: pick.difficulty,
    domainName: domains[0].name,
  });
}
