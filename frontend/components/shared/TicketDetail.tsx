"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock, ChevronDown } from "lucide-react";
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

export interface TicketDetailData {
  slug: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  type: string;
  surface: string;
  difficulty: Difficulty;
  owner?: string;
  repoName?: string;
  repoUrl?: string;
  repoStars?: number;
  explainMd: string;
  files: { name: string; locked: boolean }[];
}

interface TicketDetailProps {
  ticket: TicketDetailData;
  mode: "auth" | "public";
  username?: string;
}

export default function TicketDetail({ ticket, mode, username }: TicketDetailProps) {
  const backHref = mode === "auth" ? "/app/tickets" : "/tickets";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader mode={mode} username={username} />

      <main className="mx-auto w-full max-w-[800px] flex-1 px-6 py-10">
        <Link
          href={backHref}
          className="mb-8 inline-flex font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Back to tickets
        </Link>

        <div className="mb-6">
          {ticket.owner && ticket.repoName && (
            <div className="mb-2 flex items-center gap-3 font-mono text-xs text-muted-foreground/70">
              {ticket.repoUrl ? (
                <a
                  href={ticket.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-foreground transition-colors"
                >
                  {ticket.owner}/{ticket.repoName} ↗
                </a>
              ) : (
                <span>{ticket.owner}/{ticket.repoName}</span>
              )}
              {ticket.repoStars != null && (
                <span>⭐ {ticket.repoStars.toLocaleString()} stars</span>
              )}
            </div>
          )}
          <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{ticket.slug}</span>
            <DifficultyDots difficulty={ticket.difficulty} />
            <span className={difficultyConfig[ticket.difficulty].label}>{ticket.difficulty}</span>
            <span>·</span>
            <span>{ticket.type}</span>
            <span>·</span>
            <span>{ticket.surface}</span>
          </div>
          <h1 className="font-sans text-2xl font-semibold text-foreground leading-snug">
            {ticket.title}
          </h1>
        </div>

        {mode === "auth" && (
          <div className="mb-8">
            <Link
              href={`/app/tickets/${ticket.slug}/code`}
              className="inline-flex items-center gap-2 bg-orange px-5 py-2.5 font-mono text-xs font-semibold text-orange-foreground hover:opacity-90 transition-opacity"
            >
              Start Coding →
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-8">
          <CollapsibleSection title="Description">
            <p className="font-sans text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </p>
          </CollapsibleSection>

          <CollapsibleSection title="Acceptance Criteria">
            <p className="font-sans text-sm text-foreground leading-relaxed whitespace-pre-wrap">
              {ticket.acceptanceCriteria}
            </p>
          </CollapsibleSection>

          {ticket.files.length > 0 && (
            <CollapsibleSection title="Files">
              <div className="flex flex-wrap gap-2">
                {ticket.files.map((file) => (
                  <span
                    key={file.name}
                    className="inline-flex items-center gap-1 border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground"
                  >
                    {file.name}
                    {file.locked && <Lock size={10} className="text-muted-foreground/60" />}
                  </span>
                ))}
              </div>
            </CollapsibleSection>
          )}

          {ticket.explainMd && (
            <CollapsibleSection title="Codebase Overview" defaultOpen={false}>
              <pre className="rounded border border-border bg-card p-4 font-mono text-xs text-foreground leading-relaxed whitespace-pre-wrap overflow-x-auto">
                {ticket.explainMd}
              </pre>
            </CollapsibleSection>
          )}
        </div>
      </main>
    </div>
  );
}
