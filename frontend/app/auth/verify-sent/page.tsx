import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import ResendEmailForm from "@/components/auth/ResendEmailForm";

export const metadata: Metadata = {
  robots: "noindex,nofollow",
};

interface Props {
  searchParams: Promise<{ email?: string; type?: string }>;
}

export default async function VerifySentPage({ searchParams }: Props) {
  const { email, type } = await searchParams;
  const isReset = type === "reset";

  return (
    <AuthShell
      helperLinks={
        <>
          {isReset ? (
            <>
              Remembered it?{" "}
              <Link href="/login" className="text-foreground underline underline-offset-4 hover:text-primary">
                Log in
              </Link>
            </>
          ) : (
            <>
              Already verified?{" "}
              <Link href="/login" className="text-foreground underline underline-offset-4 hover:text-primary">
                Log in
              </Link>
            </>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-xl font-semibold text-foreground">Check your email</h1>
          <p className="text-sm text-muted-foreground">
            We sent a {isReset ? "password reset" : "verification"} link to{" "}
            {email ? (
              <span className="text-foreground font-medium">{email}</span>
            ) : (
              "your email address"
            )}
            . Click the link to {isReset ? "reset your password" : "finish creating your account"}.
          </p>
        </div>

        {!isReset && email && <ResendEmailForm email={email} />}

        {!isReset && (
          <p className="text-sm text-muted-foreground">
            Used a wrong address?{" "}
            <Link href="/signup" className="text-foreground underline underline-offset-4 hover:text-primary">
              Sign up again.
            </Link>
          </p>
        )}
      </div>
    </AuthShell>
  );
}
