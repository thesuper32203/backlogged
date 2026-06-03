"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import AppHeader from "@/components/dashboard/AppHeader";
import PersonaHeader from "@/components/shared/PersonaHeader";
import { LEVEL_LABEL, type ChallengeDetail, type Difficulty } from "@/lib/challenges";

const difficultyConfig: Record<Difficulty, { filled: number; color: string; label: string }> = {
  easy: { filled: 1, color: "bg-emerald-500", label: "text-emerald-500" },
  medium: { filled: 2, color: "bg-amber-400", label: "text-amber-400" },
  hard: { filled: 3, color: "bg-red-500", label: "text-red-500" },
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

interface TicketDetailProps {
  challenge: ChallengeDetail;
  mode: "auth" | "public";
  username?: string;
  image?: string;
}

export default function TicketDetail({ challenge, mode, username, image }: TicketDetailProps) {
  const backHref = mode === "auth" ? "/app/challenges" : "/challenges";
  const { persona } = challenge;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader mode={mode} username={username} image={image} />

      <main className="mx-auto w-full max-w-[800px] flex-1 px-6 py-10">
        <Link
          href={backHref}
          className="mb-8 inline-flex font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Back to challenges
        </Link>

        {/* Difficulty + language */}
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-sm text-muted-foreground">
          <DifficultyDots difficulty={challenge.difficulty} />
          <span className={difficultyConfig[challenge.difficulty].label}>{challenge.difficulty}</span>
          <span>·</span>
          <span>{challenge.language}</span>
        </div>

        <h1 className="mb-6 font-sans text-2xl font-semibold text-foreground leading-snug">
          {challenge.title}
        </h1>

        {/* The dev asking for help */}
        <div className="mb-8 rounded-lg border border-border bg-card p-4">
          <PersonaHeader persona={persona} />
          <p className="mt-3 font-sans text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
            {persona.message}
          </p>
        </div>

        {mode === "auth" ? (
          <div className="mb-8">
            <Link
              href={`/app/challenges/${challenge.id}/code`}
              className="inline-flex items-center gap-2 bg-orange px-5 py-2.5 font-mono text-xs font-semibold text-orange-foreground hover:opacity-90 transition-opacity"
            >
              Help them out →
            </Link>
          </div>
        ) : (
          <div className="mb-8">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 bg-orange px-5 py-2.5 font-mono text-xs font-semibold text-orange-foreground hover:opacity-90 transition-opacity"
            >
              Sign up to help →
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-8">
          <section>
            <h2 className="mb-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              The bug
            </h2>
            <p className="font-sans text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {challenge.description}
            </p>
          </section>

          <section>
            <h2 className="mb-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Expected behavior
            </h2>
            <p className="font-sans text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {challenge.expectedBehavior}
            </p>
          </section>

          {challenge.acceptanceCriteria.length > 0 && (
            <section>
              <h2 className="mb-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Acceptance criteria
              </h2>
              <ul className="flex flex-col gap-1.5">
                {challenge.acceptanceCriteria.map((c) => (
                  <li key={c} className="flex items-start gap-2 font-sans text-sm text-foreground/90 leading-relaxed">
                    <span className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 rounded-sm border border-muted-foreground/40" />
                    {c}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {challenge.constraints.length > 0 && (
            <section>
              <h2 className="mb-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Constraints
              </h2>
              <ul className="flex flex-col gap-1.5">
                {challenge.constraints.map((c) => (
                  <li key={c} className="flex items-start gap-2 font-sans text-sm text-amber-500/90 leading-relaxed">
                    <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                    {c}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export { LEVEL_LABEL };
