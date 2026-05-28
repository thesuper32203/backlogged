import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import AuthInput from "@/components/auth/AuthInput";

export const metadata: Metadata = {
  robots: "noindex,nofollow",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      helperLinks={
        <>
          Remembered it?{" "}
          <Link href="/login" className="text-foreground underline underline-offset-4 hover:text-primary">
            Log in
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold text-foreground">Reset your password</h1>
          <p className="text-sm text-muted-foreground">
            Enter the email on your account and we&apos;ll send you a link to set a new password.
          </p>
        </div>

        <form className="flex flex-col gap-4">
          <AuthInput label="Email" type="email" placeholder="you@example.com" />

          <button
            type="submit"
            className="h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Send reset link
          </button>
        </form>
      </div>
    </AuthShell>
  );
}
