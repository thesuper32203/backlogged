import { Metadata } from "next";
import Link from "next/link";
import AuthShell from "@/components/auth/AuthShell";
import AuthInput from "@/components/auth/AuthInput";
import PasswordInput from "@/components/auth/PasswordInput";
import AuthDivider from "@/components/auth/AuthDivider";
import GitHubButton from "@/components/auth/GitHubButton";

export const metadata: Metadata = {
  robots: "noindex,nofollow",
};

export default function SignupPage() {
  return (
    <AuthShell
      helperLinks={
        <>
          Already have an account?{" "}
          <Link href="/login" className="text-foreground underline underline-offset-4 hover:text-primary">
            Log in
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <h1 className="text-xl font-semibold text-foreground">Create your account</h1>

        <form className="flex flex-col gap-4">
          <AuthInput label="Email" type="email" placeholder="you@example.com" />
          <PasswordInput />

          <button
            type="submit"
            className="mt-1 h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Create account
          </button>
        </form>

        <AuthDivider />

        <GitHubButton />

        <p className="text-center text-xs text-muted-foreground">
          By signing up you agree to our{" "}
          <Link href="/terms" className="underline underline-offset-4 hover:text-foreground">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-4 hover:text-foreground">
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </AuthShell>
  );
}
