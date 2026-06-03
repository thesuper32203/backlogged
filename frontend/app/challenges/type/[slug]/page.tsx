import { Suspense } from "react";
import { notFound } from "next/navigation";
import BrowsePage from "@/components/dashboard/BrowsePage";
import { loadBrowseChallenges, getDomains, getChallengeTypes } from "@/lib/challenges-server";

interface Props {
  params: Promise<{ slug: string }>;
}

export const metadata = {
  title: "Browse challenges — backlogged",
};

export default async function PublicChallengeTypePage({ params }: Props) {
  const { slug } = await params;

  const [{ challenges, type }, domains, types] = await Promise.all([
    loadBrowseChallenges({ completedIds: new Set(), typeSlug: slug }),
    getDomains(),
    getChallengeTypes(),
  ]);

  if (!type) notFound();

  return (
    <Suspense>
      <BrowsePage
        mode="public"
        challenges={challenges}
        domains={domains}
        types={types}
        currentType={type.slug}
      />
    </Suspense>
  );
}
