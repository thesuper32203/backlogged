"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";
import { auth } from "@/lib/auth";

export type AuthState = { error?: string } | undefined;

function messageFor(e: unknown): string {
  if (e instanceof APIError) return e.message;
  return "Something went wrong. Please try again.";
}

export async function signIn(
  state: AuthState,
  formData: FormData
): Promise<AuthState> {
  try {
    await auth.api.signInEmail({
      body: {
        email: formData.get("email") as string,
        password: formData.get("password") as string,
      },
      headers: await headers(),
    });
  } catch (e) {
    if (e instanceof APIError) return { error: e.message };
    throw e;
  }
  redirect("/app/challenges");
}

export async function signUp(
  state: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = formData.get("email") as string;
  const name =
    (formData.get("name") as string)?.trim() || email.split("@")[0];
  try {
    await auth.api.signUpEmail({
      body: { name, email, password: formData.get("password") as string },
    });
  } catch (e) {
    if (e instanceof APIError) {
      if (/exist|already/i.test(e.message)) {
        return { error: "EMAIL_ALREADY_EXISTS" };
      }
      return { error: e.message };
    }
    throw e;
  }
  // Email verification is disabled, so signUpEmail auto-signs the user in.
  redirect("/app/challenges");
}

export async function signOut(): Promise<void> {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
}

export async function resetPassword(
  state: AuthState,
  formData: FormData
): Promise<AuthState> {
  try {
    await auth.api.requestPasswordReset({
      body: {
        email: formData.get("email") as string,
        redirectTo: `${process.env.BETTER_AUTH_URL}/auth/reset`,
      },
    });
  } catch (e) {
    if (e instanceof APIError) return { error: e.message };
    throw e;
  }
  redirect("/auth/verify-sent?type=reset");
}

export async function updatePassword(
  state: AuthState,
  formData: FormData
): Promise<AuthState> {
  const password = formData.get("password") as string;
  const confirm = formData.get("confirm") as string;
  const token = formData.get("token") as string;
  if (password !== confirm) return { error: "Passwords do not match." };
  if (!token) return { error: "This reset link is invalid or has expired." };

  try {
    await auth.api.resetPassword({ body: { newPassword: password, token } });
  } catch (e) {
    if (e instanceof APIError) return { error: e.message };
    throw e;
  }
  redirect("/login?reset=1");
}

export async function resendVerification(
  state: AuthState,
  formData: FormData
): Promise<AuthState> {
  try {
    await auth.api.sendVerificationEmail({
      body: {
        email: formData.get("email") as string,
        callbackURL: "/app/challenges",
      },
    });
  } catch (e) {
    if (e instanceof APIError) return { error: e.message };
    throw e;
  }
  return undefined;
}
