"use client";

import { useActionState } from "react";
import { resendVerification } from "@/app/actions/auth";

interface Props {
  email: string;
}

export default function ResendEmailForm({ email }: Props) {
  const [, action, pending] = useActionState(resendVerification, undefined);

  return (
    <form action={action}>
      <input type="hidden" name="email" value={email} />
      <button
        type="submit"
        disabled={pending}
        className="h-10 w-full rounded-lg border border-border bg-zinc-800 px-4 text-sm font-medium text-foreground hover:bg-zinc-700 transition-colors disabled:opacity-60"
      >
        {pending ? "Sending…" : "Resend email"}
      </button>
    </form>
  );
}
