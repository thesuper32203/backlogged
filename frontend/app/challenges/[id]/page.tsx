import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TicketDetail from "@/components/shared/TicketDetail";
import { DETAIL_COLUMNS, mapDetail } from "@/lib/challenges-server";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function PublicChallengePage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("challenges")
    .select(DETAIL_COLUMNS)
    .eq("id", id)
    .eq("status", "published")
    .single();

  if (!row) notFound();

  return <TicketDetail challenge={mapDetail(row)} mode="public" />;
}
