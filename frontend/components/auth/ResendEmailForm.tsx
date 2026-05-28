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
        className="h-10 w-full rounded-lg bg-orange px-4 text-sm font-medium text-orange-foreground hover:opacity-90 transition-opacity disabled:opacity-60"
      >
        {pending ? "Sending…" : "Resend email"}
      </button>
    </form>
  );
}
