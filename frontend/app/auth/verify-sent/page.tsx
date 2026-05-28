import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";

export const metadata: Metadata = {
  robots: "noindex,nofollow",
};

export default function VerifySentPage() {
  return (
    <AuthShell
      helperLinks={
        <>
          Already verified?{" "}
          <Link href="/login" className="text-foreground underline underline-offset-4 hover:text-primary">
            Log in
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold text-foreground">Check your email</h1>
          <p className="text-sm text-muted-foreground">
            We sent a verification link to <span className="text-foreground font-medium">you@example.com</span>.
            Click the link to finish creating your account.
          </p>
        </div>

        <button
          type="button"
          className="h-10 w-full rounded-lg border border-border bg-zinc-800 px-4 text-sm font-medium text-foreground hover:bg-zinc-700 transition-colors"
        >
          Resend email
        </button>

        <p className="text-sm text-muted-foreground">
          Used a wrong address?{" "}
          <Link href="/signup" className="text-foreground underline underline-offset-4 hover:text-primary">
            Sign up again.
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
