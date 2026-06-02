import "server-only";
import { getSessionUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";

// Admin gate. Primary mechanism is profiles.role = 'admin'. Because profiles are not
// auto-provisioned for Better Auth users, an ADMIN_EMAILS allowlist (comma-separated)
// bootstraps the first admins without a DB write.
export async function getAdminUser() {
  const user = await getSessionUser();
  if (!user) return null;

  const allowlist = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (user.email && allowlist.includes(user.email.toLowerCase())) return user;

  const db = createAdminClient();
  const { data } = await db.from("profiles").select("role").eq("id", user.id).single();
  if (data?.role === "admin") return user;

  return null;
}
