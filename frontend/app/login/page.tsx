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

export default function LoginPage() {
  return (
    <AuthShell
      helperLinks={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="text-foreground underline underline-offset-4 hover:text-primary">
            Sign up
          </Link>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <h1 className="text-xl font-semibold text-foreground">Welcome back</h1>

        <form className="flex flex-col gap-4">
          <AuthInput label="Email" type="email" placeholder="you@example.com" />
          <div className="flex flex-col gap-1">
            <PasswordInput />
            <div className="flex justify-end">
              <Link
                href="/auth/forgot-password"
                className="text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            className="mt-1 h-10 w-full rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Log in
          </button>
        </form>

        <AuthDivider />

        <GitHubButton />
      </div>
    </AuthShell>
  );
}
