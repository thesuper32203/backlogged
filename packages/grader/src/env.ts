/** Grader configuration, loaded from .env / .env.local at the repo root. */

for (const f of ['.env', '.env.local']) {
  try { process.loadEnvFile(f); } catch { /* optional */ }
}

export const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
export const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const GRADER_PORT = Number(process.env.GRADER_PORT) || 8787;
export const CORS_ORIGIN = process.env.GRADER_CORS_ORIGIN || process.env.NEXT_PUBLIC_SITE_URL || '*';

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('grader: missing SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) / SUPABASE_SERVICE_ROLE_KEY in .env(.local)');
  process.exit(1);
}
