"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import ChallengeOfDay from "@/components/dashboard/ChallengeOfDay";
import DomainChallengeList from "@/components/dashboard/DomainChallengeList";
import type { ChallengeSummary, TaxonomyRef } from "@/lib/challenges";

const SectorOrbit = dynamic(() => import("@/components/dashboard/SectorOrbit"), { ssr: false });

interface DashboardClientProps {
  domainStats: Record<string, number>;
  challengeOfDay: ChallengeSummary | null;
  challenges: ChallengeSummary[];
  domains: TaxonomyRef[];
}

export default function DashboardClient({
  domainStats,
  challengeOfDay,
  challenges,
  domains,
}: DashboardClientProps) {
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const selectedDomain = selectedSlug
    ? domains.find((d) => d.slug === selectedSlug) ?? null
    : null;

  return (
    <div
      style={{
        maxWidth: 1040,
        margin: "0 auto",
        padding: "32px 24px 64px",
      }}
    >
      {/* Top: Orbit + Challenge of the Day */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 340px",
          gap: 24,
          alignItems: "stretch",
        }}
        className="dashboard-grid"
      >
        {/* SectorOrbit */}
        <div
          style={{
            height: 540,
            position: "relative",
          }}
        >
          <SectorOrbit domainStats={domainStats} onSectorClick={setSelectedSlug} />
          <p
            style={{
              position: "absolute",
              bottom: 0,
              left: "50%",
              transform: "translateX(-50%)",
              fontFamily: "var(--font-geist-mono), monospace",
              fontSize: 9.5,
              letterSpacing: ".14em",
              textTransform: "uppercase",
              color: "#5A5854",
              whiteSpace: "nowrap",
            }}
          >
            Click a sector to browse challenges
          </p>
        </div>

        {/* Challenge of the Day */}
        <div style={{ minHeight: 0 }}>
          {challengeOfDay ? (
            <ChallengeOfDay challenge={challengeOfDay} />
          ) : (
            <div
              style={{
                background: "rgba(24,25,28,.78)",
                border: "1px solid rgba(255,255,255,.10)",
                borderRadius: 16,
                padding: "20px 22px",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <span
                style={{
                  fontFamily: "var(--font-geist-mono), monospace",
                  fontSize: 11,
                  color: "#5A5854",
                  letterSpacing: ".08em",
                  textTransform: "uppercase",
                }}
              >
                No challenges published yet
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Domain challenge list — shown when a sector is selected */}
      {selectedSlug && selectedDomain && (
        <DomainChallengeList
          domainSlug={selectedSlug}
          domainName={selectedDomain.name}
          challenges={challenges}
        />
      )}

      <style>{`
        @media (max-width: 700px) {
          .dashboard-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}
