"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import AppHeader from "@/components/dashboard/AppHeader";

function CollapsibleSection({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section>
      <button
        onClick={() => setOpen((v) => !v)}
        className="mb-3 flex w-full items-center gap-2 font-mono text-xs font-semibold uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
      >
        <ChevronDown
          size={12}
          className={`transition-transform duration-200 ${open ? "" : "-rotate-90"}`}
        />
        {title}
      </button>
      {open && children}
    </section>
  );
}

type Difficulty = "easy" | "medium" | "hard";

const difficultyConfig: Record<Difficulty, { filled: number; color: string; label: string }> = {
  easy:   { filled: 1, color: "bg-emerald-500", label: "text-emerald-500" },
  medium: { filled: 2, color: "bg-amber-400",   label: "text-amber-400"   },
  hard:   { filled: 3, color: "bg-red-500",     label: "text-red-500"     },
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

export interface ChallengeDetailData {
  id: string;
  title: string;
  description: string;
  proofTests: string[];
  difficulty: Difficulty;
  repoFullName?: string;
  repoUrl?: string;
  repoStars?: number;
  language?: string;
  license?: string;
  prNumber?: number | null;
  files: { name: string; locked: boolean }[];
}

interface TicketDetailProps {
  challenge: ChallengeDetailData;
  mode: "auth" | "public";
  username?: string;
}

export default function TicketDetail({ challenge, mode, username }: TicketDetailProps) {
  const backHref = mode === "auth" ? "/app/challenges" : "/challenges";
  const prRef = challenge.prNumber ? `#${challenge.prNumber}` : "";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader mode={mode} username={username} />

      <main className="mx-auto w-full max-w-[800px] flex-1 px-6 py-10">
        <Link
          href={backHref}
          className="mb-8 inline-flex font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Back to challenges
        </Link>

        <div className="mb-6">
          {challenge.repoFullName && (
            <div className="mb-2 flex flex-wrap items-center gap-3 font-mono text-xs text-muted-foreground/70">
              {challenge.repoUrl ? (
                <a
                  href={challenge.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors"
                >
                  {challenge.repoFullName}{prRef} ↗
                </a>
              ) : (
                <span>{challenge.repoFullName}{prRef}</span>
              )}
              {challenge.repoStars != null && (
                <span>⭐ {challenge.repoStars.toLocaleString()}</span>
              )}
              {challenge.license && <span>{challenge.license}</span>}
            </div>
          )}
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-sm text-muted-foreground">
            <DifficultyDots difficulty={challenge.difficulty} />
            <span className={difficultyConfig[challenge.difficulty].label}>{challenge.difficulty}</span>
            {challenge.language && (
              <>
                <span>·</span>
                <span>{challenge.language}</span>
              </>
            )}
          </div>
          <h1 className="font-sans text-2xl font-semibold text-foreground leading-snug">
            {challenge.title}
          </h1>
        </div>

        {mode === "auth" && (
          <div className="mb-8">
            <Link
              href={`/app/challenges/${challenge.id}/code`}
              className="inline-flex items-center gap-2 bg-orange px-5 py-2.5 font-mono text-xs font-semibold text-orange-foreground hover:opacity-90 transition-opacity"
            >
              Start Coding →
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-8">
          <CollapsibleSection title="The bug">
            <p className="font-sans text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {challenge.description}
            </p>
          </CollapsibleSection>

          {challenge.proofTests.length > 0 && (
            <CollapsibleSection title="Tests you must make pass">
              <ul className="flex flex-col gap-1.5">
                {challenge.proofTests.map((t) => (
                  <li
                    key={t}
                    className="border-l-2 border-emerald-500/40 pl-3 font-mono text-xs text-foreground/90 leading-relaxed"
                  >
                    {t}
                  </li>
                ))}
              </ul>
            </CollapsibleSection>
          )}

          {challenge.files.length > 0 && (
            <CollapsibleSection title="Files you can edit">
              <div className="flex flex-wrap gap-2">
                {challenge.files.map((file) => (
                  <span
                    key={file.name}
                    className="inline-flex items-center gap-1 border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground"
                  >
                    {file.name}
                  </span>
                ))}
              </div>
            </CollapsibleSection>
          )}
        </div>
      </main>
    </div>
  );
}
