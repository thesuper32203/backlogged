import { Suspense } from "react";
import { getSessionUser } from "@/lib/session";
import BrowsePage from "@/components/dashboard/BrowsePage";
import {
  loadBrowseChallenges,
  completedIdsForUser,
  getDomains,
  getChallengeTypes,
} from "@/lib/challenges-server";

export const metadata = {
  title: "Challenges — backlogged",
  robots: { index: false, follow: false },
};

export default async function AppChallengesPage() {
  const user = await getSessionUser();
  const username = user?.name ?? "you";
  const image = user?.image ?? undefined;

  const completedIds = await completedIdsForUser(user?.id);
  const [{ challenges }, domains, types] = await Promise.all([
    loadBrowseChallenges({ completedIds }),
    getDomains(),
    getChallengeTypes(),
  ]);

  return (
    <Suspense>
      <BrowsePage
        mode="auth"
        username={username}
        image={image}
        challenges={challenges}
        domains={domains}
        types={types}
      />
    </Suspense>
  );
}
