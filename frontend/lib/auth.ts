import { betterAuth } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { Pool } from "pg";
import { Resend } from "resend";

const from = process.env.EMAIL_FROM ?? "noreply@backlogged.dev";

async function sendEmail(to: string, subject: string, text: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn(`[auth] RESEND_API_KEY not set — skipping email to ${to}: ${subject}`);
    return;
  }
  await new Resend(apiKey).emails.send({ from, to, subject, text });
}

const googleProvider =
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        },
      }
    : undefined;

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: new Pool({
    connectionString:
      process.env.BETTER_AUTH_DATABASE_URL ?? process.env.DATABASE_URL,
  }),
  emailAndPassword: {
    enabled: true,
    // Email-free mode: no domain/provider configured. Signup auto-signs-in.
    // Flip to true (and set RESEND_API_KEY) to require verification.
    requireEmailVerification: false,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Reset your backlogged password",
        `Reset your password: ${url}`
      );
    },
  },
  emailVerification: {
    sendOnSignUp: false,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail(
        user.email,
        "Verify your backlogged email",
        `Verify your email: ${url}`
      );
    },
  },
  socialProviders: googleProvider,
  plugins: [nextCookies()],
});
