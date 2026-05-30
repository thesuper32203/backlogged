"use client";

import { createClient } from "@/lib/supabase/client";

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

async function authHeaders(): Promise<Record<string, string>> {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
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
