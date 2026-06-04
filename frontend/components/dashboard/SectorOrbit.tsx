"use client";

import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";

// Dashboard-only orbit. Distinct from the landing/SectorOrbit marketing piece so the
// two can diverge: this one is data-driven (per-user domain stats) and interactive —
// clicking a sector that has challenges calls onSectorClick to reveal them below.

/* ── Geometry ───────────────────────────────────────────────────── */
const STAGE = 620;
const CX = STAGE / 2;
const CY = STAGE / 2;
const RADIUS = 232;

type Tone = "orange" | "green";

interface Sector {
  name: string;
  mono: string;
  pct: number;
  tone: Tone;
  angle: number;
  r: number;
  slug?: string;
}

const SECTORS: Sector[] = [
  { name: "Fintech",               mono: "Fi", pct: 94, tone: "green",  angle: -90,  r: 16,  slug: "fintech"    },
  { name: "AI / ML",               mono: "AI", pct: 98, tone: "green",  angle: -60,  r: -26, slug: "ai-ml"      },
  { name: "Frontend",              mono: "FE", pct: 82, tone: "green",  angle: -30,  r: 12,  slug: "frontend"   },
  { name: "Backend",               mono: "BE", pct: 76, tone: "orange", angle: 0,    r: -17, slug: "backend"    },
  { name: "Full Stack",            mono: "FS", pct: 88, tone: "green",  angle: 30,   r: 17,  slug: "full-stack" },
  { name: "Logistics",             mono: "Lo", pct: 61, tone: "orange", angle: 60,   r: -32, slug: "logistics"  },
  { name: "Big Tech",              mono: "BT", pct: 91, tone: "green",  angle: 90,   r: 16  },
  { name: "Healthcare & Biotech",  mono: "HB", pct: 73, tone: "orange", angle: 120,  r: -11 },
  { name: "Transportation",        mono: "Tr", pct: 58, tone: "orange", angle: 150,  r: 14  },
  { name: "Government & Defense",  mono: "GD", pct: 49, tone: "orange", angle: 180,  r: -26 },
  { name: "Automotive",            mono: "Au", pct: 66, tone: "orange", angle: 210,  r: 17  },
  { name: "E-commerce & Retail",   mono: "EC", pct: 84, tone: "green",  angle: 240,  r: -20 },
];

const TONE: Record<Tone, { fg: string }> = {
  orange: { fg: "#E08A4F" },
  green:  { fg: "#4FB389" },
};

const toRad = (d: number) => (d * Math.PI) / 180;
const round = (n: number) => Math.round(n * 100) / 100;
const pos = (angle: number, r = 0) => ({
  x: round(CX + (RADIUS + r) * Math.cos(toRad(angle))),
  y: round(CY + (RADIUS + r) * Math.sin(toRad(angle))),
});

/* ── Rings + dotted radial guides ───────────────────────────────── */
function RadialField() {
  return (
    <svg
      width={STAGE}
      height={STAGE}
      viewBox={`0 0 ${STAGE} ${STAGE}`}
      style={{ position: "absolute", inset: 0, zIndex: 5, pointerEvents: "none" }}
    >
      {[118, 176, RADIUS, 272].map((r, i) => (
        <circle
          key={i}
          cx={CX}
          cy={CY}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,.12)"
          strokeWidth="1"
          opacity={0.9 - i * 0.18}
        />
      ))}
      {SECTORS.map((s, i) => {
        const a = toRad(s.angle);
        return (
          <line
            key={i}
            x1={round(CX + 70 * Math.cos(a))}
            y1={round(CY + 70 * Math.sin(a))}
            x2={round(CX + (RADIUS + s.r) * Math.cos(a))}
            y2={round(CY + (RADIUS + s.r) * Math.sin(a))}
            stroke="rgba(224,138,79,.42)"
            strokeWidth="1"
            strokeDasharray="1.5 6"
            strokeLinecap="round"
            opacity="0.7"
          />
        );
      })}
    </svg>
  );
}

/* ── Particle rings (CSS spin + twinkle) ────────────────────────── */
function ParticleRing({
  count, r, color, size, dir, dur,
}: {
  count: number; r: number; color: string; size: number; dir: 1 | -1; dur: number;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        willChange: "transform",
        animation: `${dir > 0 ? "so-spin" : "so-spinRev"} ${dur}s linear infinite`,
      }}
    >
      {Array.from({ length: count }).map((_, i) => {
        const a = (360 / count) * i;
        const x = round(CX + r * Math.cos(toRad(a)));
        const y = round(CY + r * Math.sin(toRad(a)));
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x - size / 2,
              top: y - size / 2,
              width: size,
              height: size,
              borderRadius: "50%",
              background: color,
              willChange: "opacity,transform",
              animation: `so-twinkle ${2.6 + (i % 4) * 0.5}s ease-in-out infinite`,
              animationDelay: `${(i * 0.2).toFixed(1)}s`,
            }}
          />
        );
      })}
    </div>
  );
}

function Particles() {
  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 8, pointerEvents: "none" }}>
      <ParticleRing count={12} r={RADIUS}  color="#E08A4F"              size={5}   dir={1}  dur={64}  />
      <ParticleRing count={7}  r={176}     color="rgba(224,138,79,.5)"  size={3.5} dir={-1} dur={90}  />
      <ParticleRing count={5}  r={272}     color="rgba(255,255,255,.28)" size={3}  dir={1}  dur={120} />
    </div>
  );
}

/* ── Center card ────────────────────────────────────────────────── */
function CenterCard() {
  return (
    <div
      style={{
        position: "absolute",
        left: CX,
        top: CY,
        transform: "translate(-50%,-50%)",
        zIndex: 30,
        pointerEvents: "none",
      }}
    >
      {/* breathing glow */}
      <motion.div
        aria-hidden
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: 230,
          height: 230,
          borderRadius: "50%",
          background:
            "radial-gradient(circle, rgba(224,138,79,.22) 0%, rgba(224,138,79,.07) 40%, rgba(224,138,79,0) 70%)",
          transform: "translate(-50%,-50%)",
          filter: "blur(2px)",
          willChange: "transform,opacity",
        }}
        animate={{ scale: [1, 1.12, 1], opacity: [0.65, 1, 0.65] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        style={{ position: "relative", willChange: "transform" }}
        animate={{ scale: [1, 1.025, 1] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      >
        <div
          style={{
            width: 116,
            height: 116,
            borderRadius: 22,
            background: "rgba(26,28,32,.88)",
            border: "1px solid rgba(255,255,255,.10)",
            padding: 13,
            display: "flex",
            boxShadow:
              "0 14px 36px -12px rgba(0,0,0,.6), 0 40px 80px -34px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.08)",
          }}
        >
          <div
            style={{
              flex: 1,
              borderRadius: 13,
              background: "linear-gradient(160deg, rgba(255,255,255,.07), rgba(255,255,255,.02))",
              border: "1px solid rgba(255,255,255,.07)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <svg width="36" height="30" viewBox="0 0 40 34">
              <line x1="20" y1="8" x2="9"  y2="24" stroke="#C98A5E" strokeWidth="1.6" />
              <line x1="20" y1="8" x2="31" y2="24" stroke="#C98A5E" strokeWidth="1.6" />
              <line x1="20" y1="8" x2="20" y2="24" stroke="#C98A5E" strokeWidth="1.6" />
              <circle cx="20" cy="7"  r="4.4" fill="#E08A4F" />
              <circle cx="9"  cy="26" r="3.6" fill="#1c1e22" stroke="#E08A4F" strokeWidth="1.6" />
              <circle cx="20" cy="26" r="3.6" fill="#1c1e22" stroke="#E08A4F" strokeWidth="1.6" />
              <circle cx="31" cy="26" r="3.6" fill="#1c1e22" stroke="#E08A4F" strokeWidth="1.6" />
            </svg>
            <span
              style={{
                fontFamily: "var(--font-geist-mono), monospace",
                fontSize: 9,
                letterSpacing: ".18em",
                color: "#B9A892",
                fontWeight: 600,
              }}
            >
              SECTORS
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

/* ── Sector card ────────────────────────────────────────────────── */
function SectorCard({
  sector,
  index,
  domainPct,
  onSectorClick,
  hasData,
}: {
  sector: Sector;
  index: number;
  domainPct?: number;
  onSectorClick?: (slug: string) => void;
  hasData: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  const p = pos(sector.angle, sector.r);
  const effectivePct = domainPct !== undefined ? domainPct : sector.pct;
  const effectiveTone: Tone = domainPct !== undefined ? (domainPct >= 70 ? "green" : "orange") : sector.tone;
  const t = TONE[effectiveTone];
  const dur   = 4 + ((index * 1.37) % 4);
  const drift = 3 + ((index * 0.9) % 3);
  const delay = 0.5 + index * 0.12;
  const ky = index % 2 === 0 ? [0, -9, 0] : [0, 9, 0];
  const kx = index % 3 === 0 ? [0, drift, 0] : [0, -drift, 0];
  const isClickable = hasData;

  const inner = (
    <div
      style={{
        position: "absolute",
        left: p.x,
        top: p.y,
        transform: "translate(-50%,-50%)",
        zIndex: hovered ? 40 : 20,
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.82 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 14, delay }}
      >
        <motion.div
          style={{ willChange: "transform" }}
          animate={hovered ? { y: 0, x: 0, scale: 1.08 } : { y: ky, x: kx, scale: 1 }}
          transition={{
            y:     { duration: dur,       repeat: hovered ? 0 : Infinity, ease: "easeInOut" },
            x:     { duration: dur * 1.4, repeat: hovered ? 0 : Infinity, ease: "easeInOut" },
            scale: { duration: 0.2, ease: "easeOut" },
          }}
        >
          <div
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            onClick={() => {
              if (isClickable && sector.slug) onSectorClick?.(sector.slug);
            }}
            style={{
              width: 112,
              borderRadius: 16,
              padding: "10px 12px",
              background: hovered && !hasData ? "rgba(30,31,35,.88)" : "rgba(24,25,28,.78)",
              border: `1px solid ${hovered ? (hasData ? "rgba(224,138,79,.55)" : "rgba(255,255,255,.28)") : "rgba(255,255,255,.10)"}`,
              outline: "1px solid rgba(255,255,255,.04)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
              cursor: isClickable ? "pointer" : "default",
              boxShadow: hovered
                ? hasData
                  ? "0 10px 26px -12px rgba(0,0,0,.55), 0 26px 56px -30px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.06), 0 0 18px 4px rgba(224,138,79,.28)"
                  : "0 10px 26px -12px rgba(0,0,0,.55), 0 26px 56px -30px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.06), 0 0 14px 3px rgba(255,255,255,.08)"
                : "0 10px 26px -12px rgba(0,0,0,.55), 0 26px 56px -30px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.06)",
              transition: "border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease",
            }}
          >
            {/* header row: monogram + metric */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: "rgba(255,255,255,.05)",
                  border: "1px solid rgba(255,255,255,.08)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: "var(--font-geist-mono), monospace",
                  fontSize: 11.5,
                  fontWeight: 600,
                  letterSpacing: ".02em",
                  color: "#B9B7AE",
                }}
              >
                {sector.mono}
              </div>
              <div style={{ display: "flex", alignItems: "baseline", gap: 2, color: hasData ? t.fg : "#5A5854", fontWeight: 700 }}>
                <span style={{ fontSize: 18, letterSpacing: "-.01em" }}>{effectivePct}</span>
                <span style={{ fontSize: 10.5, fontWeight: 600, opacity: 0.85 }}>%</span>
              </div>
            </div>

            {/* label block */}
            <div>
              <div
                style={{
                  fontSize: 11.5,
                  lineHeight: 1.2,
                  fontWeight: 600,
                  color: "#ECEAE4",
                  letterSpacing: "-.01em",
                  textWrap: "pretty" as React.CSSProperties["textWrap"],
                }}
              >
                {sector.name}
              </div>
              <div
                style={{
                  fontFamily: "var(--font-geist-mono), monospace",
                  fontSize: 8,
                  letterSpacing: ".15em",
                  textTransform: "uppercase",
                  color: isClickable ? "#8E8C84" : "#5A5854",
                  marginTop: 3,
                }}
              >
                {isClickable ? "VIEW CHALLENGES" : "COMING SOON"}
              </div>
            </div>

            {/* progress bar */}
            <div
              style={{
                height: 4,
                borderRadius: 4,
                background: "rgba(255,255,255,.09)",
                overflow: "hidden",
              }}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${effectivePct}%` }}
                transition={{ delay: delay + 0.25, duration: 0.9, ease: "easeOut" }}
                style={{ height: "100%", borderRadius: 5, background: hasData ? t.fg : "#3A3835", opacity: 0.85, width: `${effectivePct}%` }}
              />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );

  return inner;
}

/* ── Root export ────────────────────────────────────────────────── */
interface SectorOrbitProps {
  domainStats?: Record<string, number>;
  onSectorClick?: (slug: string) => void;
}

export default function SectorOrbit({ domainStats, onSectorClick }: SectorOrbitProps = {}) {
  const [scale, setScale] = useState(1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fit = () => {
      const el = containerRef.current;
      if (!el) return;
      const { width, height } = el.getBoundingClientRect();
      const m = Math.min(width, height);
      if (m > 0) setScale(Math.min(1.06, (m * 0.94) / STAGE));
    };
    fit();
    const raf = requestAnimationFrame(fit);
    window.addEventListener("resize", fit);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <>
      {/* CSS keyframes for particle spin + twinkle — hoisted to <head> by React 19 */}
      <style>{`
        @keyframes so-spin    { to { transform: rotate(360deg);  } }
        @keyframes so-spinRev { to { transform: rotate(-360deg); } }
        @keyframes so-twinkle {
          0%,100% { opacity: .25; transform: scale(.8);    }
          50%      { opacity: .9;  transform: scale(1.15); }
        }
        @media (prefers-reduced-motion: reduce) {
          [style*="so-spin"], [style*="so-spinRev"], [style*="so-twinkle"] {
            animation: none !important;
          }
        }
      `}</style>
      <div
        ref={containerRef}
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            position: "relative",
            width: STAGE,
            height: STAGE,
            transform: `scale(${scale})`,
            transformOrigin: "center",
          }}
        >
          <RadialField />
          <Particles />
          {SECTORS.map((s, i) => (
            <SectorCard
              key={s.name}
              sector={s}
              index={i}
              domainPct={domainStats ? (s.slug ? (domainStats[s.slug] ?? 0) : 0) : undefined}
              onSectorClick={onSectorClick}
              hasData={domainStats ? !!(s.slug && s.slug in domainStats) : !!s.slug}
            />
          ))}
          <CenterCard />
        </div>
      </div>
    </>
  );
}
