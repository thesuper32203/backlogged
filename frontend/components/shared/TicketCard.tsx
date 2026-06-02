import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LEVEL_LABEL, type ChallengeSummary, type Difficulty } from "@/lib/challenges";

const difficultyConfig: Record<Difficulty, { filled: number; color: string }> = {
  easy: { filled: 1, color: "bg-emerald-500" },
  medium: { filled: 2, color: "bg-amber-400" },
  hard: { filled: 3, color: "bg-red-500" },
};

function DifficultyDots({ difficulty }: { difficulty: Difficulty }) {
  const { filled, color } = difficultyConfig[difficulty];
  return (
    <span className="inline-flex items-center gap-0.5" title={difficulty}>
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={`inline-block h-2 w-2 rounded-full ${i <= filled ? color : "bg-muted-foreground/25"}`}
        />
      ))}
    </span>
  );
}

interface TicketCardProps {
  challenge: ChallengeSummary;
  href: string;
  showCompleted?: boolean;
}

export default function TicketCard({ challenge, href, showCompleted = false }: TicketCardProps) {
  const { persona } = challenge;
  const completed = showCompleted && challenge.completed;

  return (
    <div className="relative rounded-lg border border-border bg-card p-5 font-mono text-sm transition-colors group-hover:border-foreground/30">
      {completed ? (
        <span className="absolute right-4 top-4 bg-primary px-2 py-0.5 font-sans text-xs font-medium text-primary-foreground">
          completed
        </span>
      ) : (
        <div className="absolute right-4 top-4 font-mono text-xs text-muted-foreground/70">
          {persona.channel}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
        <DifficultyDots difficulty={challenge.difficulty} />
        <span>{challenge.difficulty}</span>
        <span>·</span>
        <span>{challenge.language}</span>
      </div>

      <h3 className="mb-2 font-sans text-base font-semibold leading-snug text-foreground">
        {challenge.title}
      </h3>

      <p className="mb-4 font-sans text-sm leading-relaxed text-muted-foreground">
        {challenge.excerpt}
      </p>

      <div className="flex items-end justify-between gap-4">
        <span className="font-mono text-xs text-muted-foreground/80">
          {persona.name} · {LEVEL_LABEL[persona.level]}
        </span>

        <Link
          href={href}
          className="inline-flex shrink-0 items-center gap-1 border border-border px-3 py-1 font-mono text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:text-foreground"
        >
          View ticket <ArrowRight size={11} />
        </Link>
      </div>
    </div>
  );
}
