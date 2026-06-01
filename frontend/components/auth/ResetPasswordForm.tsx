"use client";

import { useActionState } from "react";
import { updatePassword } from "@/app/actions/auth";
import PasswordInput from "./PasswordInput";
import InlineError from "./InlineError";

export default function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(updatePassword, undefined);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold text-foreground">Set a new password</h1>

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="token" value={token} />
        <PasswordInput label="New password" id="new-password" name="password" />
        <PasswordInput label="Confirm new password" id="confirm-password" name="confirm" />

        {state?.error && <InlineError message={state.error} />}

        <button
          type="submit"
          disabled={pending}
          className="mt-1 h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-60"
        >
          {pending ? "Updating…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
