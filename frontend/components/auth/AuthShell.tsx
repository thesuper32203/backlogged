import Link from "next/link";

interface AuthShellProps {
  children: React.ReactNode;
  helperLinks?: React.ReactNode;
}

export default function AuthShell({ children, helperLinks }: AuthShellProps) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <Link
        href="/"
        className="mb-8 font-mono text-lg font-semibold text-foreground tracking-tight"
      >
        backlogged
      </Link>

      <div className="w-full max-w-[400px] rounded-xl border border-border bg-zinc-900 p-8 shadow-lg">
        {children}
      </div>

      {helperLinks && (
        <div className="mt-6 text-sm text-muted-foreground">{helperLinks}</div>
      )}
    </div>
  );
}
