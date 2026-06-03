import { Suspense } from "react";
import BrowsePage from "@/components/dashboard/BrowsePage";
import { loadBrowseChallenges, getDomains, getChallengeTypes } from "@/lib/challenges-server";

export const metadata = {
  title: "Browse challenges — backlogged",
};

export default async function PublicChallengesPage() {
  const [{ challenges }, domains, types] = await Promise.all([
    loadBrowseChallenges({ completedIds: new Set() }),
    getDomains(),
    getChallengeTypes(),
  ]);

  return (
    <Suspense>
      <BrowsePage mode="public" challenges={challenges} domains={domains} types={types} />
    </Suspense>
  );
}
