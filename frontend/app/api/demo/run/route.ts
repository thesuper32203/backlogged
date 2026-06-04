import { runChallenge } from "@/lib/piston";
import { checkRateLimit } from "@/lib/rate-limit";
import type { TestCase } from "@/lib/challenges";
import type { RunResponse } from "@/app/api/run/route";

const DEMO_CHALLENGE = {
  language: "python",
  entryFunction: "average",
  testCases: [
    { name: "handles empty list", args: [[]], expected: 0 },
    { name: "averages positive numbers", args: [[1, 3]], expected: 2.0 },
    { name: "single element", args: [[5]], expected: 5.0 },
  ] satisfies TestCase[],
};

function err(error: string, status: number) {
  return Response.json({ testResults: [], allPassed: false, error }, { status });
}

function getIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0].trim() : "unknown").slice(0, 64);
}

export async function POST(req: Request) {
  const ip = getIp(req);
  const limit = await checkRateLimit(`demo:${ip}`, 15, 60);
  if (!limit.allowed) {
    return err(`rate limit exceeded — retry in ${limit.retryAfter}s`, 429);
  }

  let body: { code?: string };
  try {
    body = await req.json();
  } catch {
    return err("invalid JSON body", 400);
  }

  const { code } = body;
  if (typeof code !== "string" || code.length === 0) {
    return err("code is required", 400);
  }
  if (Buffer.byteLength(code, "utf8") > 10_000) {
    return err("code too large", 413);
  }

  const run = await runChallenge({
    language: DEMO_CHALLENGE.language,
    userCode: code,
    entryFunction: DEMO_CHALLENGE.entryFunction,
    testCases: DEMO_CHALLENGE.testCases,
  });

  const payload: RunResponse = {
    testResults: run.results,
    allPassed: run.allPassed,
    error: run.error,
  };
  return Response.json(payload);
}
