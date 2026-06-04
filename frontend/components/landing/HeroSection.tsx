"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { python } from "@codemirror/lang-python";
import { EditorView } from "@codemirror/view";
import { Loader2 } from "lucide-react";

const BROKEN_CODE = `def average(nums):
    return sum(nums) / len(nums)`;

const EXTENSIONS = [EditorView.lineWrapping, python()];

interface TestResult {
  name: string;
  passed: boolean;
  got?: string;
  error?: string;
}

type RunState = "idle" | "running" | "done";

export default function HeroSection() {
  const [code, setCode] = useState(BROKEN_CODE);
  const [runState, setRunState] = useState<RunState>("idle");
  const [results, setResults] = useState<TestResult[]>([]);
  const [allPassed, setAllPassed] = useState(false);
  const [runError, setRunError] = useState<string | undefined>();

  const onRun = useCallback(async () => {
    if (runState === "running") return;
    setRunState("running");
    setRunError(undefined);
    try {
      const res = await fetch("/api/demo/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      setResults(data.testResults ?? []);
      setAllPassed(data.allPassed ?? false);
      setRunError(data.error);
    } catch {
      setRunError("network error");
      setResults([]);
      setAllPassed(false);
    } finally {
      setRunState("done");
    }
  }, [code, runState]);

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
                href="/onboarding"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium h-11 px-8 bg-orange text-orange-foreground hover:opacity-90 transition-opacity"
              >
                Get started
              </Link>
              <a
                href="#how-it-works"
                className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}
              >
                How it works ↓
              </a>
            </div>
          </div>

          {/* Right: interactive editor */}
          <div
            className="hidden lg:flex flex-col overflow-hidden"
            style={{
              background: "oklch(0.08 0 0)",
              border: "1px solid oklch(0.26 0.005 265)",
            }}
          >
            {/* File label + run button */}
            <div
              className="flex items-center justify-between px-4 py-2.5"
              style={{ borderBottom: "1px solid oklch(0.26 0.005 265)" }}
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs" style={{ color: "oklch(0.55 0 0)" }}>
                  utils.py
                </span>
                <span
                  className="font-mono text-xs px-1.5 py-0.5"
                  style={{
                    background: "oklch(0.20 0.04 145 / 0.5)",
                    color: "oklch(0.70 0.18 145)",
                  }}
                >
                  live demo
                </span>
              </div>
              <button
                onClick={onRun}
                disabled={runState === "running"}
                className="inline-flex items-center gap-1.5 px-3 py-1 font-mono text-xs font-semibold transition-opacity hover:opacity-80 disabled:opacity-50"
                style={{
                  background: "oklch(0.65 0.20 50)",
                  color: "oklch(0.98 0 0)",
                }}
              >
                {runState === "running" ? (
                  <Loader2 size={11} className="animate-spin" />
                ) : (
                  <span>▶</span>
                )}
                Run
              </button>
            </div>

            {/* Editor */}
            <div style={{ maxHeight: "160px", overflow: "hidden" }}>
              <CodeMirror
                value={code}
                theme={oneDark}
                extensions={EXTENSIONS}
                onChange={setCode}
                style={{ fontSize: "13px" }}
                basicSetup={{
                  lineNumbers: true,
                  foldGutter: false,
                  highlightActiveLine: true,
                  autocompletion: false,
                }}
              />
            </div>

            {/* Test results */}
            <div
              className="px-4 py-3 font-mono text-xs"
              style={{ borderTop: "1px solid oklch(0.26 0.005 265)", minHeight: "88px" }}
            >
              {runState === "idle" && (
                <p style={{ color: "oklch(0.42 0 0)" }}>
                  Fix the bug above, then hit Run ▶
                </p>
              )}

              {runState === "running" && (
                <p style={{ color: "oklch(0.55 0 0)" }} className="flex items-center gap-2">
                  <Loader2 size={11} className="animate-spin" />
                  running tests…
                </p>
              )}

              {runState === "done" && (
                <>
                  <div className="flex items-center justify-between mb-2" style={{ color: "oklch(0.48 0 0)" }}>
                    <span>test results</span>
                    {results.length > 0 && (
                      <span style={{ color: allPassed ? "oklch(0.70 0.18 145)" : "oklch(0.72 0.16 25)" }}>
                        {results.filter((r) => r.passed).length} / {results.length} passed
                      </span>
                    )}
                  </div>
                  {runError && results.length === 0 && (
                    <div style={{ color: "oklch(0.72 0.16 25)" }}>✗ {runError}</div>
                  )}
                  {results.map((t) => (
                    <div
                      key={t.name}
                      style={{ color: t.passed ? "oklch(0.64 0.16 145)" : "oklch(0.72 0.16 25)" }}
                    >
                      {t.passed ? "✓" : "✗"} {t.name}
                      {!t.passed && t.error ? ` — ${t.error}` : ""}
                      {!t.passed && !t.error && t.got !== undefined ? ` — got ${t.got}` : ""}
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
