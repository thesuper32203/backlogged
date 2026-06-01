import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { Pool } from "pg";

const socialProviders: Record<string, { clientId: string; clientSecret: string }> = {};

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  };
}

if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  socialProviders.github = {
    clientId: process.env.GITHUB_CLIENT_ID,
    clientSecret: process.env.GITHUB_CLIENT_SECRET,
  };
}

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [
    "http://localhost:3000",
    "http://localhost:3001",
    // Vercel assigns a fresh deploy hash per build; the wildcard keeps every
    // backlogged-finished-* deployment trusted without re-listing each one.
    "https://backlogged-finished-*.vercel.app",
    "https://backlogged-finished.vercel.app",
  ],
  database: new Pool({
    connectionString:
      process.env.BETTER_AUTH_DATABASE_URL ?? process.env.DATABASE_URL,
  }),
  // Social-only: sign-in is Google + GitHub OAuth. Email/password is disabled.
  socialProviders,
  plugins: [nextCookies()],
});
