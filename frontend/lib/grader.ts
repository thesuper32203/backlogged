"use client";

/** Base URL of the Docker grader service (separate origin; see .env.example). */
const BASE = process.env.NEXT_PUBLIC_GRADER_URL ?? "";

export interface ProofTestResult {
  title: string;
  passed: boolean;
}

export interface GradeResponse {
  outcome: "passed" | "failed" | "error";
  proofTests: ProofTestResult[];
  newFailures: string[];
  durationMs: number;
  log?: string;
  referenceDiff?: string | null;
  error?: string;
}

function errorResponse(error: string): GradeResponse {
  return { outcome: "error", proofTests: [], newFailures: [], durationMs: 0, error };
}

/** Fetch a visible file's broken-snapshot contents to seed the editor. */
export async function fetchBrokenFile(challengeId: string, path: string): Promise<string> {
  const res = await fetch(`${BASE}/api/challenges/${challengeId}/files/${path}`);
  if (!res.ok) throw new Error(`failed to load ${path} (${res.status})`);
  return res.text();
}

/** Iterative "run my tests" — hits the stateless grader directly; persists nothing. */
export async function runTests(
  challengeId: string,
  files: Record<string, string>
): Promise<GradeResponse> {
  const res = await fetch(`${BASE}/api/challenges/${challengeId}/run`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ files }),
  });
  const body = (await res.json()) as GradeResponse;
  if (!res.ok && !body.outcome) return errorResponse(body.error ?? `grader ${res.status}`);
  return body;
}

/**
 * Final submit. Goes through the same-origin Next.js route handler (not the grader
 * directly) so the request carries the Better Auth session cookie: the server reads
 * the session, grades, and writes a user-scoped `submissions` row.
 */
export async function submitSolution(
  challengeId: string,
  files: Record<string, string>
): Promise<GradeResponse> {
  const res = await fetch(`/api/grade/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId, files }),
  });
  const body = (await res.json()) as GradeResponse;
  if (!res.ok && !body.outcome) return errorResponse(body.error ?? `submit ${res.status}`);
  return body;
}
