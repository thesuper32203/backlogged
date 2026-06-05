"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/admin-auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseChallengeJson } from "@/lib/challenge-schema";

type ChallengeStatus = "draft" | "approved" | "published";

export interface ActionState {
  error?: string;
  errors?: string[];
}

export async function createChallenge(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await getAdminUser();
  if (!admin) return { error: "Not authorized." };

  const json = String(formData.get("json") ?? "");
  const parsed = parseChallengeJson(json);
  if (!parsed.ok || !parsed.data) return { errors: parsed.errors };

  const db = createAdminClient();
  const { data: inserted, error } = await db
    .from("challenges")
    .insert(parsed.data.challenge)
    .select("id")
    .single();

  if (error || !inserted) return { error: error?.message ?? "Insert failed." };

  const { error: solErr } = await db.from("challenge_solutions").insert({
    challenge_id: inserted.id,
    solution_code: parsed.data.solutionCode,
  });
  if (solErr) return { error: `Challenge saved but solution failed: ${solErr.message}` };

  revalidatePath("/admin/challenges");
  redirect(`/admin/challenges/${inserted.id}`);
}

export async function setChallengeStatus(id: string, status: ChallengeStatus) {
  const admin = await getAdminUser();
  if (!admin) return;

  const db = createAdminClient();
  await db.from("challenges").update({ status }).eq("id", id);
  revalidatePath("/admin/challenges");
  revalidatePath(`/admin/challenges/${id}`);
}

export async function publishAllDrafts() {
  const admin = await getAdminUser();
  if (!admin) return;

  const db = createAdminClient();
  await db.from("challenges").update({ status: "published" }).eq("status", "draft");
  revalidatePath("/admin/challenges");
}

export async function updateChallenge(
  id: string,
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await getAdminUser();
  if (!admin) return { error: "Not authorized." };

  const toArray = (val: string) =>
    val
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

  const patch = {
    title: String(formData.get("title") ?? "").trim(),
    description: String(formData.get("description") ?? "").trim(),
    expected_behavior: String(formData.get("expected_behavior") ?? "").trim(),
    acceptance_criteria: toArray(String(formData.get("acceptance_criteria") ?? "")),
    constraints: toArray(String(formData.get("constraints") ?? "")),
    difficulty: String(formData.get("difficulty") ?? "easy"),
    language: String(formData.get("language") ?? "").trim(),
    file_name: String(formData.get("file_name") ?? "").trim(),
    entry_function: String(formData.get("entry_function") ?? "").trim(),
    persona_name: String(formData.get("persona_name") ?? "").trim(),
    persona_level: String(formData.get("persona_level") ?? "junior"),
    persona_channel: String(formData.get("persona_channel") ?? "").trim(),
    persona_message: String(formData.get("persona_message") ?? "").trim(),
  };

  if (!patch.title) return { error: "Title is required." };

  const db = createAdminClient();
  const { error } = await db.from("challenges").update(patch).eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin/challenges");
  revalidatePath(`/admin/challenges/${id}`);
  redirect(`/admin/challenges/${id}`);
}

export async function deleteChallenge(id: string) {
  const admin = await getAdminUser();
  if (!admin) return;

  const db = createAdminClient();
  await db.from("challenges").delete().eq("id", id);
  revalidatePath("/admin/challenges");
  redirect("/admin/challenges");
}
