import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/session";
import TicketDetail from "@/components/shared/TicketDetail";
import { DETAIL_COLUMNS, mapDetail } from "@/lib/challenges-server";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AppChallengePage({ params }: Props) {
  const { id } = await params;
  const db = createAdminClient();

  const [{ data: row }, user] = await Promise.all([
    db.from("challenges").select(DETAIL_COLUMNS).eq("id", id).single(),
    getSessionUser(),
  ]);

  if (!row) notFound();

  return <TicketDetail challenge={mapDetail(row)} mode="auth" username={user?.name ?? "you"} image={user?.image ?? undefined} />;
}
