import Link from "next/link";
import { ArrowRight } from "lucide-react";

type Difficulty = "easy" | "medium" | "hard";

interface TicketCardProps {
  difficulty: Difficulty;
  language?: string;
  title: string;
  excerpt: string;
  files: { name: string; locked: boolean }[];
  completed?: boolean;
  href?: string;
  repoFullName?: string;
  repoStars?: number;
}

const difficultyConfig: Record<Difficulty, { filled: number; color: string }> = {
  easy:   { filled: 1, color: "bg-emerald-500" },
  medium: { filled: 2, color: "bg-amber-400" },
  hard:   { filled: 3, color: "bg-red-500" },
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

export default function TicketCard({
  difficulty,
  language,
  title,
  excerpt,
  files,
  completed = false,
  href,
  repoFullName,
  repoStars,
}: TicketCardProps) {
  return (
    <div className="relative rounded-lg border border-border bg-card p-5 font-mono text-sm group-hover:border-foreground/30 transition-colors">
      {completed && (
        <span className="absolute right-4 top-4 bg-primary px-2 py-0.5 text-xs font-sans font-medium text-primary-foreground">
          completed
        </span>
      )}

      {repoFullName && !completed && (
        <div className="absolute right-4 top-4 flex items-center gap-2 font-mono text-xs text-muted-foreground/70">
          {repoStars != null && (
            <span>⭐ {repoStars >= 1000 ? `${(repoStars / 1000).toFixed(1)}k` : repoStars}</span>
          )}
          <span>{repoFullName}</span>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
        <DifficultyDots difficulty={difficulty} />
        <span>{difficulty}</span>
        {language && (
          <>
            <span>·</span>
            <span>{language}</span>
          </>
        )}
      </div>

      <h3 className="mb-2 font-sans text-base font-semibold text-foreground leading-snug">
        {title}
      </h3>

      <p className="mb-4 text-muted-foreground leading-relaxed font-sans text-sm">
        {excerpt}
      </p>

      <div className="flex items-end justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          {files.map((file) => (
            <span
              key={file.name}
              className="inline-flex items-center gap-1 border border-border px-2 py-0.5 text-xs text-muted-foreground"
            >
              {file.name}
            </span>
          ))}
        </div>

        {href && (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 border border-border px-3 py-1 font-mono text-xs text-muted-foreground hover:border-foreground/40 hover:text-foreground transition-colors"
          >
            Learn more <ArrowRight size={11} />
          </Link>
        )}
      </div>
    </div>
  );
}
