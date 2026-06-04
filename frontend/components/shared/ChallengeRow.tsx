"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ChallengeSummary, Difficulty } from "@/lib/challenges";

interface ChallengeRowProps {
  challenge: ChallengeSummary;
  href: string;
  showCompleted?: boolean;
}

const DIFF_STYLE: Record<Difficulty, string> = {
  easy: "text-emerald-400 border-emerald-500/40 bg-emerald-500/10",
  medium: "text-orange-400 border-orange-500/40 bg-orange-500/10",
  hard: "text-red-400 border-red-500/40 bg-red-500/10",
};

const LANG_LOGO: Record<string, string> = {
  python: "/language_logo/python.png",
};

const LANG_BADGE: Record<string, { label: string; color: string; bg: string }> = {
  javascript: { label: "JS", color: "#000000", bg: "#f7df1e" },
  typescript: { label: "TS", color: "#ffffff", bg: "#3178c6" },
};

function LanguageIcon({ language }: { language: string }) {
  const logo = LANG_LOGO[language];
  if (logo) {
    return (
      <Image
        src={logo}
        alt={language}
        width={24}
        height={24}
        className="python-logo rounded object-contain"
      />
    );
  }
  const badge = LANG_BADGE[language] ?? {
    label: language.slice(0, 2).toUpperCase(),
    color: "#fff",
    bg: "#555",
  };
  return (
    <span
      className="inline-flex h-6 w-6 items-center justify-center rounded text-[10px] font-bold leading-none"
      style={{ color: badge.color, backgroundColor: badge.bg }}
    >
      {badge.label}
    </span>
  );
}

function TaxonomyBadge({ name }: { name: string }) {
  return (
    <span className="inline-block rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
      {name}
    </span>
  );
}

export default function ChallengeRow({ challenge, href, showCompleted = false }: ChallengeRowProps) {
  const router = useRouter();
  const completed = showCompleted && challenge.completed;

  return (
    <tr
      onClick={() => router.push(href)}
      className="cursor-pointer transition-colors hover:bg-card/60"
    >
      <td className="px-4 py-3.5">
        <span className="flex items-center gap-2.5">
          {showCompleted && (
            completed ? (
              <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
            ) : (
              <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-muted-foreground/30" />
            )
          )}
          <span className={cn("font-sans text-sm font-medium", completed ? "text-emerald-300" : "text-foreground")}>
            {challenge.title}
          </span>
        </span>
      </td>

      <td className="px-4 py-3.5">
        <div className="flex flex-wrap gap-1">
          {challenge.types.length > 0
            ? challenge.types.map((t) => <TaxonomyBadge key={t.slug} name={t.name} />)
            : <span className="text-muted-foreground/40 font-mono text-[10px]">—</span>}
        </div>
      </td>

      <td className="px-4 py-3.5">
        <div className="flex flex-wrap gap-1">
          {challenge.domains.length > 0
            ? challenge.domains.map((d) => <TaxonomyBadge key={d.slug} name={d.name} />)
            : <span className="text-muted-foreground/40 font-mono text-[10px]">—</span>}
        </div>
      </td>

      <td className="px-4 py-3.5">
        <LanguageIcon language={challenge.language} />
      </td>

      <td className="px-4 py-3.5">
        <span className={cn("inline-block rounded border px-2 py-0.5 font-mono text-[10px] capitalize", DIFF_STYLE[challenge.difficulty])}>
          {challenge.difficulty}
        </span>
      </td>
    </tr>
  );
}
