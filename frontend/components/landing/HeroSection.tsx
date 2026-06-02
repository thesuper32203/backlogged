import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

const codeLines = [
  { type: "ctx",    text: "  async function getUser(id) {" },
  { type: "remove", text: "-   const url = '/api/users'" },
  { type: "add",    text: "+   const url = `/api/users/${id}`" },
  { type: "ctx",    text: "    const res = await fetch(url)" },
  { type: "ctx",    text: "    return res.json()" },
  { type: "ctx",    text: "  }" },
];

const tests = [
  "returns correct user by id",
  "throws on unknown id",
  "handles missing argument",
];

export default function HeroSection() {
  return (
    <section className="flex min-h-[calc(100svh-3.5rem)] items-center px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-2">

          {/* Left: headline + CTA */}
          <div>
            <h1
              className="mb-6 font-bold tracking-tight text-foreground leading-[0.95] [overflow-wrap:anywhere] min-w-0"
              style={{ fontSize: "clamp(2.5rem, 6.5vw, 5.5rem)" }}
            >
              Fix real bugs.
              <br />
              Become{" "}
              <span className="text-orange">formidable.</span>
            </h1>

            <p className="mb-8 max-w-md text-base leading-relaxed text-muted-foreground">
              Real codebases. Real bug-fix commits. Graded by the repo&apos;s
              real test suite — not vibes.
            </p>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/challenges"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium h-11 px-8 bg-orange text-orange-foreground hover:opacity-90 transition-opacity"
              >
                Browse challenges
              </Link>
              <a
                href="#how-it-works"
                className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}
              >
                How it works ↓
              </a>
            </div>
          </div>

          {/* Right: code diff mockup */}
          <div
            className="hidden lg:flex flex-col overflow-hidden"
            style={{
              background: "oklch(0.08 0 0)",
              border: "1px solid oklch(0.26 0.005 265)",
            }}
          >
            {/* File label */}
            <div
              className="flex items-center gap-3 px-4 py-2.5"
              style={{ borderBottom: "1px solid oklch(0.26 0.005 265)" }}
            >
              <span className="font-mono text-xs" style={{ color: "oklch(0.55 0 0)" }}>
                getUser.js
              </span>
              <span
                className="font-mono text-xs px-1.5 py-0.5"
                style={{
                  background: "oklch(0.20 0.04 145 / 0.5)",
                  color: "oklch(0.70 0.18 145)",
                }}
              >
                challenge #42
              </span>
            </div>

            {/* Diff */}
            <div
              className="overflow-x-auto p-4"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "0.8rem",
                lineHeight: "1.85",
              }}
            >
              {codeLines.map((line, i) => (
                <div
                  key={i}
                  className="px-2"
                  style={{
                    background:
                      line.type === "remove"
                        ? "oklch(0.18 0.10 25 / 0.35)"
                        : line.type === "add"
                        ? "oklch(0.16 0.08 145 / 0.35)"
                        : undefined,
                    color:
                      line.type === "remove"
                        ? "oklch(0.72 0.16 25)"
                        : line.type === "add"
                        ? "oklch(0.78 0.18 145)"
                        : "oklch(0.48 0 0)",
                  }}
                >
                  {line.text}
                </div>
              ))}
            </div>

            {/* Test results */}
            <div
              className="px-4 py-3 font-mono text-xs"
              style={{ borderTop: "1px solid oklch(0.26 0.005 265)" }}
            >
              <div
                className="flex items-center justify-between mb-2"
                style={{ color: "oklch(0.48 0 0)" }}
              >
                <span>test results</span>
                <span style={{ color: "oklch(0.70 0.18 145)" }}>3 / 3 passed</span>
              </div>
              {tests.map((t) => (
                <div key={t} style={{ color: "oklch(0.64 0.16 145)" }}>
                  ✓ {t}
                </div>
              ))}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
