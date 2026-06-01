import GoogleButton from "./GoogleButton";
import GitHubButton from "./GitHubButton";

export default function LoginForm() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold text-foreground">Welcome back</h1>
        <p className="text-sm text-muted-foreground">
          Continue with one of the providers below.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <GoogleButton />
        <GitHubButton />
      </div>
    </div>
  );
}
