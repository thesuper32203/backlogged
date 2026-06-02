import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import BrowsePage from "@/components/dashboard/BrowsePage";
import { SUMMARY_COLUMNS, mapSummary } from "@/lib/challenges-server";
import type { ChallengeSummary } from "@/lib/challenges";

export const metadata = {
  title: "Browse challenges — backlogged",
};

export default async function PublicChallengesPage() {
  const supabase = await createClient();

  const { data: rows } = await supabase
    .from("challenges")
    .select(SUMMARY_COLUMNS)
    .eq("status", "published")
    .order("created_at", { ascending: false });

  const challenges: ChallengeSummary[] = (rows ?? []).map((row) => mapSummary(row, false));

  return (
    <Suspense>
      <BrowsePage mode="public" challenges={challenges} />
    </Suspense>
  );
}
