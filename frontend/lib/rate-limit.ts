import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Postgres-backed fixed-window limiter (see migrations/20260602_rate_limits.sql).
// Keyed per authenticated user + action so the cap holds across serverless instances.

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

export async function checkRateLimit(
  key: string,
  max: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const db = createAdminClient();
  const { data, error } = await db.rpc("check_rate_limit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });

  const row = Array.isArray(data) ? data[0] : data;
  if (error || !row) {
    // Fail open: a limiter outage must never block legitimate grading.
    if (error) console.error("rate-limit rpc failed:", error.message);
    return { allowed: true, remaining: max, retryAfter: 0 };
  }

  return { allowed: row.allowed, remaining: row.remaining, retryAfter: row.retry_after };
}
