"use client";

import { useActionState } from "react";
import { resetPassword } from "@/app/actions/auth";
import AuthInput from "./AuthInput";
import InlineError from "./InlineError";

export default function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(resetPassword, undefined);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-foreground">Reset your password</h1>
        <p className="text-sm text-muted-foreground">
          Enter the email on your account and we&apos;ll send you a link to set a new password.
        </p>
      </div>

      <form action={action} className="flex flex-col gap-4">
        <AuthInput label="Email" name="email" type="email" placeholder="you@example.com" />

        {state?.error && <InlineError message={state.error} />}

        <button
          type="submit"
          disabled={pending}
          className="h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {pending ? "Sending…" : "Send reset link"}
        </button>
      </form>
    </div>
  );
}
