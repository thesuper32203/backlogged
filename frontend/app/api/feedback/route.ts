import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  const user = await getSessionUser();

  let body: { rating?: number; text?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid JSON" }, { status: 400 });
  }

  const { rating, text } = body;
  if (!rating || rating < 1 || rating > 5) {
    return Response.json({ error: "rating required (1–5)" }, { status: 400 });
  }

  const db = createAdminClient();
  const { error } = await (db as any).from("app_feedback").insert({
    user_id: user?.id ?? null,
    rating,
    comment: text ?? "",
  });

  if (error) {
    console.error("app_feedback insert failed:", error.message);
    return Response.json({ error: "failed to save" }, { status: 500 });
  }

  return Response.json({ ok: true });
}
