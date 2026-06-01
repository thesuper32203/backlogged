"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import AuthInput from "./AuthInput";
import PasswordInput from "./PasswordInput";
import AuthDivider from "./AuthDivider";
import GoogleButton from "./GoogleButton";
import InlineError from "./InlineError";

export default function SignupForm() {
  const [state, action, pending] = useActionState(signUp, undefined);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-foreground">Create your account</h1>

      <form action={action} className="flex flex-col gap-4">
        <AuthInput label="Name" name="name" type="text" placeholder="Ada Lovelace" />
        <AuthInput label="Email" name="email" type="email" placeholder="you@example.com" />
        <PasswordInput id="password" name="password" />

        {state?.error && (
          state.error === "EMAIL_ALREADY_EXISTS" ? (
            <p className="text-sm text-destructive">
              An account with that email already exists.{" "}
              <Link href="/login" className="underline underline-offset-4 hover:text-destructive/80">
                Log in instead?
              </Link>
            </p>
          ) : (
            <InlineError message={state.error} />
          )
        )}

        <button
          type="submit"
          disabled={pending}
          className="mt-1 h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {pending ? "Creating account…" : "Create account"}
        </button>
      </form>

      <AuthDivider />
      <GoogleButton />

      <p className="text-center text-xs text-muted-foreground">
        By signing up you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-4 hover:text-foreground">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
