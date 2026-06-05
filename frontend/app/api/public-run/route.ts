import { createAdminClient } from "@/lib/supabase/admin";
import { runChallenge } from "@/lib/piston";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MAX_CODE_BYTES,
  RATE_LIMIT_MAX,
  RATE_LIMIT_WINDOW_SECONDS,
  type TestCase,
} from "@/lib/challenges";
import type { RunResponse } from "@/app/api/run/route";

// Unauthenticated grading for the pre-onboarding "try it" challenge on the landing
// page. No session required, so abuse is bounded by an IP-keyed rate limit and by
// restricting execution to published challenges only (no draft solutions, no DB writes).

function err(error: string, status: number) {
  return Response.json({ testResults: [], allPassed: false, error }, { status });
}

function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export async function POST(req: Request) {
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

  const limit = await checkRateLimit(
    `public-run:${clientIp(req)}`,
    RATE_LIMIT_MAX,
    RATE_LIMIT_WINDOW_SECONDS
  );
  if (!limit.allowed) {
    return err(`rate limit exceeded — retry in ${limit.retryAfter}s`, 429);
  }

  const db = createAdminClient();
  const { data: row, error: fetchError } = await db
    .from("challenges")
    .select("language, file_name, entry_function, test_cases, status")
    .eq("id", challengeId)
    .single();

  if (fetchError || !row || row.status !== "published") return err("challenge not found", 404);

  const run = await runChallenge({
    language: row.language,
    userCode: code,
    entryFunction: row.entry_function,
    testCases: (row.test_cases as unknown as TestCase[]) ?? [],
  });

  const payload: RunResponse = {
    testResults: run.results,
    allPassed: run.allPassed,
    stdout: run.stdout,
    stderr: run.stderr,
    error: run.error,
  };
  return Response.json(payload);
}
