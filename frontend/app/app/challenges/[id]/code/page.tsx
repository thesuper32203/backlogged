import { notFound, redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/session";
import CodingSpace from "@/components/shared/CodingSpace";
import { DETAIL_COLUMNS, mapDetail } from "@/lib/challenges-server";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CodingSpacePage({ params }: Props) {
  const { id } = await params;
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const db = createAdminClient();

  const [{ data: row }, { count }] = await Promise.all([
    db.from("challenges").select(DETAIL_COLUMNS).eq("id", id).single(),
    db
      .from("reviews")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("challenge_id", id),
  ]);

  if (!row) notFound();

  return (
    <CodingSpace
      challenge={mapDetail(row)}
      username={user.name ?? "you"}
      image={user.image ?? undefined}
      reviewsUsed={count ?? 0}
    />
  );
}
