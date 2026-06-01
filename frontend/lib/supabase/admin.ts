import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Service-role client. Bypasses RLS — NEVER import this into client components.
// SUPABASE_SERVICE_ROLE_KEY is not a NEXT_PUBLIC_* var, so this only resolves on the server.
// Auth is now enforced at the app layer via the Better Auth session, so any
// user-scoped read/write must filter by the authenticated user's id in code.
export function createAdminClient() {
  const url =
    process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    throw new Error(
      "Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY for admin client"
    );
  }

  return createClient<Database>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
