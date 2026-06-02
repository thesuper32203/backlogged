import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import EditChallengeForm from "./EditChallengeForm";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditChallengePage({ params }: Props) {
  const { id } = await params;
  const db = createAdminClient();
  const { data: row } = await db
    .from("challenges")
    .select(
      "id, title, description, expected_behavior, acceptance_criteria, constraints, difficulty, language, file_name, entry_function, persona_name, persona_level, persona_channel, persona_message"
    )
    .eq("id", id)
    .single();

  if (!row) notFound();

  return <EditChallengeForm challenge={row} />;
}
