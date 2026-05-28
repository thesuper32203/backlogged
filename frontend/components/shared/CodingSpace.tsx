"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import AppHeader from "@/components/dashboard/AppHeader";
import type { Difficulty } from "@/lib/mock-tickets";

const difficultyDots: Record<Difficulty, string> = {
  easy: "●○○",
  medium: "●●○",
  hard: "●●●",
};

interface FileEntry {
  path: string;
  editable: boolean;
  content: string;
}

interface Props {
  slug: string;
  title: string;
  description: string;
  acceptanceCriteria: string;
  difficulty: Difficulty;
  type: string;
  surface: string;
  files: FileEntry[];
  username: string;
}

export default function CodingSpace({
  slug,
  title,
  description,
  acceptanceCriteria,
  difficulty,
  type,
  surface,
  files,
  username,
}: Props) {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeFile = files[activeIndex] ?? null;

  return (
    <div className="flex h-screen flex-col bg-background overflow-hidden">
      <AppHeader mode="auth" username={username} />

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Objective panel */}
        <aside className="w-[300px] shrink-0 border-r border-border flex flex-col overflow-hidden">
          <div className="border-b border-border px-4 py-2.5">
            <Link
              href={`/app/tickets/${slug}`}
              className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              ← back to ticket
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col gap-6">
            <div>
              <div className="mb-1.5 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{slug}</span>
                <span title={difficulty}>{difficultyDots[difficulty]}</span>
              </div>
              <div className="mb-3 flex flex-wrap gap-x-2 font-mono text-xs text-muted-foreground">
                <span>{type}</span>
                <span>·</span>
                <span>{surface}</span>
              </div>
              <h1 className="font-sans text-sm font-semibold text-foreground leading-snug">
                {title}
              </h1>
            </div>

            <section>
              <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Objective
              </h2>
              <p className="font-sans text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                {description}
              </p>
            </section>

            <section>
              <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                Acceptance Criteria
              </h2>
              <p className="font-sans text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">
                {acceptanceCriteria}
              </p>
            </section>
          </div>

          <div className="border-t border-border p-4">
            <button className="w-full bg-orange px-4 py-2 font-mono text-xs font-semibold text-orange-foreground hover:opacity-90 transition-opacity">
              Submit →
            </button>
          </div>
        </aside>

        {/* Right: Editor panel */}
        <main className="flex flex-1 flex-col overflow-hidden">
          {files.length === 0 ? (
            <div className="flex h-full items-center justify-center font-mono text-xs text-muted-foreground">
              No files attached to this ticket.
            </div>
          ) : (
            <>
              {/* File tabs */}
              <div className="flex items-stretch border-b border-border overflow-x-auto shrink-0 bg-background">
                {files.map((file, i) => {
                  const fileName = file.path.split("/").pop() ?? file.path;
                  const isActive = i === activeIndex;
                  return (
                    <button
                      key={file.path}
                      onClick={() => setActiveIndex(i)}
                      className={`flex items-center gap-1.5 border-r border-border px-4 py-2.5 font-mono text-xs shrink-0 transition-colors ${
                        isActive
                          ? "bg-card text-foreground border-b-2 border-b-orange"
                          : "text-muted-foreground hover:text-foreground hover:bg-card/60"
                      }`}
                    >
                      {fileName}
                      {!file.editable && (
                        <Lock size={10} className="text-muted-foreground/50" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Full file path breadcrumb */}
              <div className="border-b border-border px-4 py-1 font-mono text-[10px] text-muted-foreground/60 shrink-0 bg-background">
                {activeFile?.path}
              </div>

              {/* Code display */}
              <div className="flex-1 overflow-auto bg-card">
                {activeFile?.content ? (
                  <pre className="p-6 font-mono text-xs text-foreground leading-relaxed whitespace-pre">
                    {activeFile.content}
                  </pre>
                ) : (
                  <div className="flex h-full items-center justify-center font-mono text-xs text-muted-foreground">
                    No content available for this file.
                  </div>
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
