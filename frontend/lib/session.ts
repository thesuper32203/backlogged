import { headers } from "next/headers";
import { auth } from "@/lib/auth";

// Server-side source of truth for the authenticated user. Validates the
// Better Auth session cookie (the proxy only does an optimistic existence check).
export async function getSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}
