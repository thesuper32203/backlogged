import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";

export const metadata: Metadata = {
  robots: "noindex,nofollow",
};

export default function VerifyPage() {
  return (
    <AuthShell>
      <div className="flex flex-col items-center gap-6 text-center">
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold text-foreground">Email verified ✓</h1>
          <p className="text-sm text-muted-foreground">
            You&apos;re all set. Welcome to backlogged.
          </p>
        </div>

        <Link
          href="/app/challenges"
          className="h-10 w-full flex items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Continue to challenges →
        </Link>
      </div>
    </AuthShell>
  );
}
