import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface AuthShellProps {
  children: React.ReactNode;
  helperLinks?: React.ReactNode;
}

export default function AuthShell({ children, helperLinks }: AuthShellProps) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-[400px] mb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft size={14} />
          Home
        </Link>
      </div>

      <Link
        href="/"
        className="mb-8 font-mono text-lg font-bold text-foreground tracking-tight"
      >
        backlogged
      </Link>

      <div className="w-full max-w-[400px] border border-border border-t-2 border-t-primary bg-card p-8">
        {children}
      </div>

      {helperLinks && (
        <div className="mt-6 text-sm text-muted-foreground">{helperLinks}</div>
      )}
    </div>
  );
}
