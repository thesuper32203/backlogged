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

// TODO(auth-migration): submissions are no longer tied to a user here. The grader
// previously received a Supabase JWT to identify the user. With Better Auth, the
// submit flow should go through a Next.js server action that reads the session and
// passes the user id to the grader (or persists the submission server-side).
async function authHeaders(): Promise<Record<string, string>> {
  return {};
}

/** Fetch a visible file's broken-snapshot contents to seed the editor. */
export async function fetchBrokenFile(challengeId: string, path: string): Promise<string> {
  const res = await fetch(`${BASE}/api/challenges/${challengeId}/files/${path}`);
  if (!res.ok) throw new Error(`failed to load ${path} (${res.status})`);
  return res.text();
}

async function grade(
  challengeId: string,
  endpoint: "run" | "submit",
  files: Record<string, string>
): Promise<GradeResponse> {
  const res = await fetch(`${BASE}/api/challenges/${challengeId}/${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(await authHeaders()) },
    body: JSON.stringify({ files }),
  });
  const body = (await res.json()) as GradeResponse;
  if (!res.ok && !body.outcome) {
    return { outcome: "error", proofTests: [], newFailures: [], durationMs: 0, error: body.error ?? `grader ${res.status}` };
  }
  return body;
}

export const runTests = (challengeId: string, files: Record<string, string>) =>
  grade(challengeId, "run", files);

export const submitSolution = (challengeId: string, files: Record<string, string>) =>
  grade(challengeId, "submit", files);
