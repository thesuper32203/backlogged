import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import CodingSpace from "@/components/shared/CodingSpace";
import { DETAIL_COLUMNS, mapDetail } from "@/lib/challenges-server";

// The pre-onboarding "try it" challenge. Landing-page CTAs route here so a visitor
// fixes one real bug before being sent into the onboarding/signup flow on success.
const ONBOARDING_CHALLENGE_ID = "9bc42198-19f4-4169-8170-926abed96a30";

export default async function StartPage() {
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("challenges")
    .select(DETAIL_COLUMNS)
    .eq("id", ONBOARDING_CHALLENGE_ID)
    .eq("status", "published")
    .single();

  if (!row) notFound();

  return <CodingSpace challenge={mapDetail(row)} username="you" reviewsUsed={0} isPublic />;
}
