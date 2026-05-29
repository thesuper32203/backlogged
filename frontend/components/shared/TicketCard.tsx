import Link from "next/link";
import { Lock, ArrowRight } from "lucide-react";

type Difficulty = "easy" | "medium" | "hard";

interface TicketFile {
  name: string;
  locked: boolean;
}

interface TicketCardProps {
  slug: string;
  difficulty: Difficulty;
  type: string;
  surface: string;
  title: string;
  excerpt: string;
  files: TicketFile[];
  completed?: boolean;
  href?: string;
  owner?: string;
  repoName?: string;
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
  slug,
  difficulty,
  type,
  surface,
  title,
  excerpt,
  files,
  completed = false,
  href,
  owner,
  repoName,
  repoStars,
}: TicketCardProps) {
  const inner = (
    <div className="relative rounded-lg border border-border bg-card p-5 font-mono text-sm group-hover:border-foreground/30 transition-colors">
      {completed && (
        <span className="absolute right-4 top-4 bg-primary px-2 py-0.5 text-xs font-sans font-medium text-primary-foreground">
          completed
        </span>
      )}

      {owner && repoName && (
        <div className="absolute right-4 top-4 flex items-center gap-2 font-mono text-xs text-muted-foreground/70">
          {repoStars != null && (
            <span>⭐ {repoStars >= 1000 ? `${(repoStars / 1000).toFixed(1)}k` : repoStars}</span>
          )}
          <span>{owner}/{repoName}</span>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
        <span className="text-foreground font-medium">{slug}</span>
        <DifficultyDots difficulty={difficulty} />
        <span>{difficulty}</span>
        <span>·</span>
        <span>{type}</span>
        <span>·</span>
        <span>{surface}</span>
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
              {file.locked && <Lock size={10} className="text-muted-foreground/60" />}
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

  return inner;
}
