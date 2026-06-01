import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  robots: "noindex,nofollow",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <AuthShell
      helperLinks={
        <>
          <Link href="/login" className="text-foreground underline underline-offset-4 hover:text-primary">
            Back to log in
          </Link>
        </>
      }
    >
      <ResetPasswordForm token={token ?? ""} />
    </AuthShell>
  );
}
