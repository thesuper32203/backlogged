import Link from "next/link";
import GoogleButton from "./GoogleButton";
import GitHubButton from "./GitHubButton";

export default function SignupForm() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-foreground">Create your account</h1>
        <p className="text-sm text-muted-foreground">
          Sign up with one of the providers below.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <GoogleButton />
        <GitHubButton />
      </div>

      <p className="text-center text-xs text-muted-foreground">
        By continuing you agree to our{" "}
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
  );
}
