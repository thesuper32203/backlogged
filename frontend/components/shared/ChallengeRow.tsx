import Link from "next/link";
import { CheckCircle2, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChallengeSummary } from "@/lib/challenges";

interface ChallengeRowProps {
  challenge: ChallengeSummary;
  href: string;
  showCompleted?: boolean;
}

export default function ChallengeRow({ challenge, href, showCompleted = false }: ChallengeRowProps) {
  const completed = showCompleted && challenge.completed;
  const pct = `${(challenge.completionPct * 100).toFixed(1)}%`;

  return (
    <Link
      href={href}
      className={cn(
        "flex items-center justify-between gap-4 rounded-lg border px-4 py-3.5 transition-colors",
        completed
          ? "border-emerald-500/60 bg-emerald-500/[0.06] shadow-[0_0_14px_-3px_rgba(16,185,129,0.55)] hover:bg-emerald-500/10"
          : "border-border bg-card hover:border-foreground/30"
      )}
    >
      <span className="flex min-w-0 items-center gap-3">
        {completed ? (
          <CheckCircle2 size={16} className="shrink-0 text-emerald-500" />
        ) : (
          <Circle size={16} className="shrink-0 text-muted-foreground/40" />
        )}
        <span
          className={cn(
            "truncate font-sans text-sm font-medium",
            completed ? "text-emerald-300" : "text-foreground"
          )}
        >
          {challenge.title}
        </span>
      </span>

      <span
        className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground"
        title={`${challenge.completedCount} solved`}
      >
        {pct}
      </span>
    </Link>
  );
}
