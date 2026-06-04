"use client";

import { useRouter } from "next/navigation";
import type { ChallengeSummary, Difficulty } from "@/lib/challenges";

const DIFF_COLOR: Record<Difficulty, string> = {
  easy: "#4FB389",
  medium: "#E08A4F",
  hard: "#E05A5A",
};

export default function ChallengeOfDay({ challenge }: { challenge: ChallengeSummary }) {
  const router = useRouter();

  return (
    <div
      style={{
        background: "rgba(24,25,28,.78)",
        border: "1px solid rgba(255,255,255,.10)",
        borderRadius: 16,
        padding: "20px 22px",
        display: "flex",
        flexDirection: "column",
        gap: 14,
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span
          style={{
            fontFamily: "var(--font-geist-mono), monospace",
            fontSize: 9,
            letterSpacing: ".18em",
            textTransform: "uppercase",
            color: "#E08A4F",
            fontWeight: 600,
          }}
        >
          Challenge of the Day
        </span>
        <span
          style={{
            fontFamily: "var(--font-geist-mono), monospace",
            fontSize: 9,
            letterSpacing: ".12em",
            textTransform: "uppercase",
            color: DIFF_COLOR[challenge.difficulty],
            fontWeight: 700,
            padding: "2px 7px",
            border: `1px solid ${DIFF_COLOR[challenge.difficulty]}44`,
            borderRadius: 6,
          }}
        >
          {challenge.difficulty}
        </span>
      </div>

      {/* Title */}
      <div>
        <h3
          style={{
            margin: 0,
            fontSize: 15,
            fontWeight: 700,
            lineHeight: 1.3,
            color: "#ECEAE4",
            letterSpacing: "-.01em",
          }}
        >
          {challenge.title}
        </h3>
        {challenge.domains.length > 0 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 8 }}>
            {challenge.domains.map((d) => (
              <span
                key={d.slug}
                style={{
                  fontFamily: "var(--font-geist-mono), monospace",
                  fontSize: 9,
                  letterSpacing: ".1em",
                  textTransform: "uppercase",
                  color: "#8E8C84",
                  padding: "2px 7px",
                  border: "1px solid rgba(255,255,255,.08)",
                  borderRadius: 5,
                }}
              >
                {d.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Excerpt */}
      <p
        style={{
          margin: 0,
          fontSize: 12.5,
          lineHeight: 1.55,
          color: "#A09E98",
          flex: 1,
        }}
      >
        {challenge.excerpt}
      </p>

      {/* Persona context */}
      <div
        style={{
          background: "rgba(255,255,255,.04)",
          border: "1px solid rgba(255,255,255,.07)",
          borderRadius: 10,
          padding: "10px 12px",
        }}
      >
        <span
          style={{
            fontFamily: "var(--font-geist-mono), monospace",
            fontSize: 9.5,
            color: "#7A7872",
            letterSpacing: ".06em",
          }}
        >
          {challenge.persona.name} · {challenge.persona.channel}
        </span>
        <p
          style={{
            margin: "4px 0 0",
            fontSize: 11.5,
            lineHeight: 1.45,
            color: "#CCCAC4",
            fontStyle: "italic",
          }}
        >
          &ldquo;{challenge.persona.message}&rdquo;
        </p>
      </div>

      {/* CTA */}
      <button
        onClick={() => router.push(`/app/challenges/${challenge.id}/code`)}
        style={{
          width: "100%",
          padding: "10px 0",
          borderRadius: 10,
          border: "none",
          background: "#E08A4F",
          color: "#fff",
          fontFamily: "var(--font-geist-mono), monospace",
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: ".08em",
          textTransform: "uppercase",
          cursor: "pointer",
          transition: "opacity .18s ease",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.opacity = "0.88")}
        onMouseLeave={(e) => (e.currentTarget.style.opacity = "1")}
      >
        Work on →
      </button>
    </div>
  );
}
