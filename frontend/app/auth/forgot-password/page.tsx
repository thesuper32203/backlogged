import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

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
      <ForgotPasswordForm />
    </AuthShell>
  );
}
