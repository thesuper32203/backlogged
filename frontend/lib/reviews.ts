"use client";

import type { ReviewResponse } from "@/app/api/reviews/submit/route";
import type { RunResponse } from "@/app/api/run/route";

export type { ReviewResponse, RunResponse };

export async function runCode(
  challengeId: string,
  code: string,
  isPublic = false
): Promise<RunResponse> {
  let res: Response;
  try {
    res = await fetch(isPublic ? `/api/public-run` : `/api/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeId, code }),
    });
  } catch {
    return { testResults: [], allPassed: false, error: "network error — could not reach the server" };
  }
  const body = (await res.json().catch(() => null)) as RunResponse | null;
  if (!body) return { testResults: [], allPassed: false, error: `server error (${res.status})` };
  return body;
}

export async function resetReviews(challengeId: string): Promise<void> {
  await fetch(`/api/reviews/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId }),
  }).catch(() => null);
}

/**
 * Request a review. Goes through the same-origin Next.js route so the request carries
 * the Better Auth session cookie: the server enforces the attempt cap, grades via
 * Piston, coaches via the LLM, and writes a user-scoped `reviews` row.
 */
export async function submitReview(challengeId: string, code: string): Promise<ReviewResponse> {
  let res: Response;
  try {
    res = await fetch(`/api/reviews/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeId, code }),
    });
  } catch {
    return {
      testResults: [],
      allPassed: false,
      feedback: "",
      reviewsUsed: 0,
      reviewsRemaining: 0,
      error: "network error — could not reach the server",
    };
  }

  const body = (await res.json().catch(() => null)) as ReviewResponse | null;
  if (!body) {
    return {
      testResults: [],
      allPassed: false,
      feedback: "",
      reviewsUsed: 0,
      reviewsRemaining: 0,
      error: `server error (${res.status})`,
    };
  }
  return body;
}
