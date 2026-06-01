import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

// Server-side submit: the only writer of `submissions` rows. Reads the Better Auth
// session (cookie), grades via the Docker grader (server-to-server), persists the
// attempt scoped to the authenticated user, then reveals the reference diff on a pass.
// The grader itself no longer touches the DB, so there is no double-write.

const GRADER = process.env.NEXT_PUBLIC_GRADER_URL ?? "";

interface ProofTestResult {
  title: string;
  passed: boolean;
}

interface GradeResult {
  outcome: "passed" | "failed" | "error";
  proofTests: ProofTestResult[];
  newFailures: string[];
  durationMs: number;
  log?: string;
  error?: string;
}

function err(error: string, status: number) {
  return Response.json(
    { outcome: "error", proofTests: [], newFailures: [], durationMs: 0, error },
    { status }
  );
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("unauthorized", 401);

  let body: { challengeId?: string; files?: Record<string, string> };
  try {
    body = await req.json();
  } catch {
    return err("invalid JSON body", 400);
  }
  const { challengeId, files } = body;
  if (!challengeId || !files) return err("challengeId and files are required", 400);

  let result: GradeResult;
  try {
    const res = await fetch(`${GRADER}/api/challenges/${challengeId}/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ files }),
    });
    result = (await res.json()) as GradeResult;
    if (!res.ok && !result.outcome) {
      return err(result.error ?? `grader ${res.status}`, 502);
    }
  } catch (e) {
    return err(e instanceof Error ? e.message : "grader unreachable", 502);
  }

  const db = createAdminClient();
  const { error: insertError } = await db.from("submissions").insert({
    challenge_id: challengeId,
    user_id: user.id,
    files,
    outcome: result.outcome,
    fixed_proof_tests: (result.proofTests ?? []).filter((p) => p.passed).map((p) => p.title),
    failing_titles: result.newFailures ?? [],
    duration_ms: result.durationMs ?? null,
    runner_log_tail: result.log ? result.log.slice(-2000) : null,
  });
  if (insertError) console.error("submissions insert failed:", insertError.message);

  let referenceDiff: string | null = null;
  if (result.outcome === "passed") {
    const { data } = await db
      .from("challenge_solutions")
      .select("reference_diff")
      .eq("challenge_id", challengeId)
      .single();
    referenceDiff = data?.reference_diff ?? null;
  }

  return Response.json({ ...result, referenceDiff });
}
