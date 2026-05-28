import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import PasswordInput from "@/components/auth/PasswordInput";

export const metadata: Metadata = {
  robots: "noindex,nofollow",
};

export default function ResetPasswordPage() {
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
      <div className="flex flex-col gap-6">
        <h1 className="text-xl font-semibold text-foreground">Set a new password</h1>

        <form className="flex flex-col gap-4">
          <PasswordInput label="New password" id="new-password" />
          <PasswordInput label="Confirm new password" id="confirm-password" />

          <button
            type="submit"
            className="mt-1 h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Update password
          </button>
        </form>
      </div>
    </AuthShell>
  );
}
