import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { runChallenge } from "@/lib/piston";
import { asStringArray, type TestCase } from "@/lib/challenges";

export interface RunResponse {
  testResults: { name: string; passed: boolean; got?: string; error?: string }[];
  allPassed: boolean;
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
  if (!challengeId || typeof code !== "string") {
    return err("challengeId and code are required", 400);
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

  const payload: RunResponse = {
    testResults: run.results,
    allPassed: run.allPassed,
    error: run.error,
  };
  return Response.json(payload);
}
