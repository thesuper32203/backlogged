"use client";

import { useRouter } from "next/navigation";
import type { ChallengeSummary, Difficulty } from "@/lib/challenges";

const DIFF_COLOR: Record<Difficulty, string> = {
  easy: "#4FB389",
  medium: "#E08A4F",
  hard: "#E05A5A",
};

function ChallengeCard({ challenge }: { challenge: ChallengeSummary }) {
  const router = useRouter();

  return (
    <div
      onClick={() => router.push(`/app/challenges/${challenge.id}/code`)}
      style={{
        background: "rgba(24,25,28,.78)",
        border: "1px solid rgba(255,255,255,.10)",
        borderRadius: 12,
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        cursor: "pointer",
        transition: "border-color .18s ease, box-shadow .18s ease",
      }}
      onMouseEnter={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "rgba(224,138,79,.45)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "0 0 14px 2px rgba(224,138,79,.14)";
      }}
      onMouseLeave={(e) => {
        (e.currentTarget as HTMLDivElement).style.borderColor = "rgba(255,255,255,.10)";
        (e.currentTarget as HTMLDivElement).style.boxShadow = "none";
      }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <span
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: "#ECEAE4",
            lineHeight: 1.3,
            flex: 1,
          }}
        >
          {challenge.title}
        </span>
        <span
          style={{
            fontFamily: "var(--font-geist-mono), monospace",
            fontSize: 9,
            letterSpacing: ".12em",
            textTransform: "uppercase",
            color: DIFF_COLOR[challenge.difficulty],
            fontWeight: 700,
            padding: "2px 6px",
            border: `1px solid ${DIFF_COLOR[challenge.difficulty]}44`,
            borderRadius: 5,
            flexShrink: 0,
          }}
        >
          {challenge.difficulty}
        </span>
      </div>

      <p
        style={{
          margin: 0,
          fontSize: 11.5,
          lineHeight: 1.5,
          color: "#8E8C84",
        }}
      >
        {challenge.excerpt}
      </p>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span
          style={{
            fontFamily: "var(--font-geist-mono), monospace",
            fontSize: 9.5,
            color: "#6A6864",
            letterSpacing: ".06em",
          }}
        >
          {challenge.language}
        </span>
        {challenge.completed && (
          <span
            style={{
              fontFamily: "var(--font-geist-mono), monospace",
              fontSize: 9,
              letterSpacing: ".1em",
              textTransform: "uppercase",
              color: "#4FB389",
              fontWeight: 700,
            }}
          >
            ✓ completed
          </span>
        )}
      </div>
    </div>
  );
}

interface DomainChallengeListProps {
  domainSlug: string;
  domainName: string;
  challenges: ChallengeSummary[];
}

export default function DomainChallengeList({
  domainSlug,
  domainName,
  challenges,
}: DomainChallengeListProps) {
  const filtered = challenges.filter((c) => c.domains.some((d) => d.slug === domainSlug));

  return (
    <div style={{ marginTop: 32 }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          marginBottom: 16,
        }}
      >
        <h2
          style={{
            margin: 0,
            fontSize: 14,
            fontWeight: 700,
            color: "#ECEAE4",
            letterSpacing: "-.01em",
          }}
        >
          {domainName}
        </h2>
        <span
          style={{
            fontFamily: "var(--font-geist-mono), monospace",
            fontSize: 9,
            letterSpacing: ".12em",
            textTransform: "uppercase",
            color: "#6A6864",
          }}
        >
          {filtered.length} challenge{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {filtered.length === 0 ? (
        <p
          style={{
            fontFamily: "var(--font-geist-mono), monospace",
            fontSize: 11,
            color: "#5A5854",
            letterSpacing: ".06em",
          }}
        >
          No challenges in this domain yet.
        </p>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 12,
          }}
        >
          {filtered.map((c) => (
            <ChallengeCard key={c.id} challenge={c} />
          ))}
        </div>
      )}
    </div>
  );
}
