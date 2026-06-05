import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { runChallenge } from "@/lib/piston";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MAX_CODE_BYTES,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_SECONDS,
  type TestCase,
} from "@/lib/challenges";

export interface RunResponse {
  testResults: { name: string; passed: boolean; got?: string; error?: string }[];
  allPassed: boolean;
  stdout?: string;
  stderr?: string;
  error?: string;
}

function err(error: string, status: number) {
  return Response.json({ testResults: [], allPassed: false, error }, { status });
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

  const limit = await checkRateLimit(`run:${user.id}`, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_SECONDS);
  if (!limit.allowed) {
    return err(`rate limit exceeded — retry in ${limit.retryAfter}s`, 429);
  }

  const db = createAdminClient();
  const { data: row, error: fetchError } = await db
    .from("challenges")
    .select("language, file_name, entry_function, test_cases")
    .eq("id", challengeId)
    .single();

  if (fetchError || !row) return err("challenge not found", 404);

  const run = await runChallenge({
    language: row.language,
    userCode: code,
    entryFunction: row.entry_function,
    testCases: (row.test_cases as unknown as TestCase[]) ?? [],
  });

  if (run.allPassed) {
    db.from("reviews")
      .insert({
        challenge_id: challengeId,
        user_id: user.id,
        user_code: code,
        test_results: run.results as unknown as never,
        all_passed: true,
        ai_feedback: null,
      })
      .then(({ error }) => {
        if (error) console.error("completion insert failed:", error.message);
      });
  }

  const payload: RunResponse = {
    testResults: run.results,
    allPassed: run.allPassed,
    stdout: run.stdout,
    stderr: run.stderr,
    error: run.error,
  };
  return Response.json(payload);
}
