import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });

  let body: { challengeId?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }
  if (!body.challengeId) {
    return Response.json({ error: "challengeId required" }, { status: 400 });
  }

  const db = createAdminClient();
  const { error } = await db
    .from("reviews")
    .delete()
    .eq("user_id", user.id)
    .eq("challenge_id", body.challengeId);

  if (error) {
    console.error("reviews reset failed:", error.message);
    return Response.json({ error: "reset failed" }, { status: 500 });
  }

  return Response.json({ ok: true });
}
