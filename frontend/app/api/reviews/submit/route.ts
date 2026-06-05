import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { runChallenge } from "@/lib/piston";
import { checkRateLimit } from "@/lib/rate-limit";
import { coachFeedback } from "@/lib/feedback";
import {
  MAX_REVIEWS,
  MAX_CODE_BYTES,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_SECONDS,
  asStringArray,
  type ChallengeDetail,
  type Difficulty,
  type PersonaLevel,
  type TestCase,
} from "@/lib/challenges";

// The only writer of `reviews` rows. Reads the Better Auth session, enforces the
// per-user attempt cap, grades via Piston, coaches via the LLM, then persists.

export interface ReviewResponse {
  testResults: { name: string; passed: boolean; got?: string; error?: string }[];
  allPassed: boolean;
  feedback: string;
  reviewsUsed: number;
  reviewsRemaining: number;
  stdout?: string;
  stderr?: string;
  error?: string;
}

function err(error: string, status: number) {
  return Response.json(
    { testResults: [], allPassed: false, feedback: "", reviewsUsed: 0, reviewsRemaining: 0, error },
    { status }
  );
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("unauthorized", 401);

  let body: { challengeId?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return err("invalid JSON body", 400);
  }
  const { challengeId, code } = body;
  if (!challengeId || typeof challengeId !== "string" || typeof code !== "string") {
    return err("challengeId and code are required", 400);
  }
  if (Buffer.byteLength(code, "utf8") > MAX_CODE_BYTES) {
    return err(`code exceeds ${MAX_CODE_BYTES / 1024}KB limit`, 413);
  }

  const limit = await checkRateLimit(`review:${user.id}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_SECONDS);
  if (!limit.allowed) {
    return err(`rate limit exceeded — retry in ${limit.retryAfter}s`, 429);
  }

  const db = createAdminClient();

  // Enforce the attempt cap before spending any compute.
  const { count: usedSoFar } = await db
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("challenge_id", challengeId);

  if ((usedSoFar ?? 0) >= MAX_REVIEWS) {
    return err(`no reviews left (used ${usedSoFar}/${MAX_REVIEWS})`, 429);
  }

  const { data: row, error: fetchError } = await db
    .from("challenges")
    .select(
      "id, title, description, expected_behavior, acceptance_criteria, constraints, difficulty, language, file_name, broken_code, entry_function, persona_name, persona_level, persona_channel, persona_message, test_cases"
    )
    .eq("id", challengeId)
    .single();

  if (fetchError || !row) return err("challenge not found", 404);

  const challenge: ChallengeDetail = {
    id: row.id,
    title: row.title,
    description: row.description,
    expectedBehavior: row.expected_behavior,
    acceptanceCriteria: asStringArray(row.acceptance_criteria),
    constraints: asStringArray(row.constraints),
    difficulty: row.difficulty as Difficulty,
    language: row.language,
    fileName: row.file_name,
    brokenCode: row.broken_code,
    persona: {
      name: row.persona_name,
      level: row.persona_level as PersonaLevel,
      channel: row.persona_channel,
      message: row.persona_message,
    },
  };

  const run = await runChallenge({
    language: row.language,
    userCode: code,
    entryFunction: row.entry_function,
    testCases: (row.test_cases as unknown as TestCase[]) ?? [],
  });

  const feedback = await coachFeedback({
    challenge,
    userCode: code,
    results: run.results,
    allPassed: run.allPassed,
    runError: run.error,
  });

  const { error: insertError } = await db.from("reviews").insert({
    challenge_id: challengeId,
    user_id: user.id,
    user_code: code,
    test_results: run.results as unknown as never,
    all_passed: run.allPassed,
    ai_feedback: feedback,
  });
  if (insertError) console.error("reviews insert failed:", insertError.message);

  const reviewsUsed = (usedSoFar ?? 0) + 1;

  const payload: ReviewResponse = {
    testResults: run.results,
    allPassed: run.allPassed,
    feedback,
    reviewsUsed,
    reviewsRemaining: Math.max(0, MAX_REVIEWS - reviewsUsed),
    stdout: run.stdout,
    stderr: run.stderr,
    error: run.error,
  };
  return Response.json(payload);
}
