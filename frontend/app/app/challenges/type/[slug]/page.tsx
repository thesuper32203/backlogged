import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import BrowsePage from "@/components/dashboard/BrowsePage";
import {
  loadBrowseChallenges,
  completedIdsForUser,
  getDomains,
  getChallengeTypes,
} from "@/lib/challenges-server";

interface Props {
  params: Promise<{ slug: string }>;
}

export const metadata = {
  title: "Challenges — backlogged",
  robots: { index: false, follow: false },
};

export default async function AppChallengeTypePage({ params }: Props) {
  const { slug } = await params;
  const user = await getSessionUser();

  const completedIds = await completedIdsForUser(user?.id);
  const [{ challenges, type }, domains, types] = await Promise.all([
    loadBrowseChallenges({ completedIds, typeSlug: slug }),
    getDomains(),
    getChallengeTypes(),
  ]);

  if (!type) notFound();

  return (
    <Suspense>
      <BrowsePage
        mode="auth"
        username={user?.name ?? "you"}
        image={user?.image ?? undefined}
        challenges={challenges}
        domains={domains}
        types={types}
        currentType={type.slug}
      />
    </Suspense>
  );
}
