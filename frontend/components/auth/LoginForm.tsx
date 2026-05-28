"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn } from "@/app/actions/auth";
import AuthInput from "./AuthInput";
import PasswordInput from "./PasswordInput";
import AuthDivider from "./AuthDivider";
import GoogleButton from "./GoogleButton";
import InlineError from "./InlineError";

export default function LoginForm() {
  const [state, action, pending] = useActionState(signIn, undefined);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-foreground">Welcome back</h1>

      <form action={action} className="flex flex-col gap-4">
        <AuthInput label="Email" name="email" type="email" placeholder="you@example.com" />
        <div className="flex flex-col gap-1">
          <PasswordInput id="password" name="password" />
          <div className="flex justify-end">
            <Link
              href="/auth/forgot-password"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        {state?.error && <InlineError message={state.error} />}

        <button
          type="submit"
          disabled={pending}
          className="mt-1 h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {pending ? "Logging in…" : "Log in"}
        </button>
      </form>

      <AuthDivider />
      <GoogleButton />
    </div>
  );
}
