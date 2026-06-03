import { Suspense } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/session";
import BrowsePage from "@/components/dashboard/BrowsePage";
import { SUMMARY_COLUMNS, mapSummary } from "@/lib/challenges-server";
import type { ChallengeSummary } from "@/lib/challenges";

export const metadata = {
  title: "Challenges — backlogged",
  robots: { index: false, follow: false },
};

export default async function AppChallengesPage() {
  const user = await getSessionUser();
  const username = user?.name ?? "you";
  const image = user?.image ?? undefined;
  const db = createAdminClient();

  const [{ data: rows }, { data: passed }] = await Promise.all([
    db
      .from("challenges")
      .select(SUMMARY_COLUMNS)
      .eq("status", "published")
      .order("created_at", { ascending: false }),
    user
      ? db.from("reviews").select("challenge_id").eq("user_id", user.id).eq("all_passed", true)
      : Promise.resolve({ data: [] as { challenge_id: string }[] }),
  ]);

  const completedIds = new Set((passed ?? []).map((r) => r.challenge_id));

  const challenges: ChallengeSummary[] = (rows ?? []).map((row) =>
    mapSummary(row, completedIds.has(row.id))
  );

  return (
    <Suspense>
      <BrowsePage mode="auth" username={username} image={image} challenges={challenges} />
    </Suspense>
  );
}
