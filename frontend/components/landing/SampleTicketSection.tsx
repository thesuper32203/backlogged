"use client";

import { useState, useCallback } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { python } from "@codemirror/lang-python";
import { EditorView } from "@codemirror/view";
import { Loader2 } from "lucide-react";
import PersonaHeader from "@/components/shared/PersonaHeader";

const BROKEN_CODE = `def average(nums):
    return sum(nums) / len(nums)`;

const EXTENSIONS = [EditorView.lineWrapping, python()];

const PERSONA = {
  name: "Alex Chen",
  level: "junior" as const,
  channel: "#help-needed",
  message: "hey can someone look at this? average() keeps crashing when the list is empty and I have no idea why",
};

interface TestResult {
  name: string;
  passed: boolean;
  got?: string;
  error?: string;
}

type RunState = "idle" | "running" | "done";

export default function SampleTicketSection() {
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

  const onReset = useCallback(() => {
    setCode(BROKEN_CODE);
    setRunState("idle");
    setResults([]);
    setAllPassed(false);
    setRunError(undefined);
  }, []);

  return (
    <section className="border-t border-border px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-4xl">
        <h2 className="mb-2 text-center text-2xl font-bold text-foreground sm:text-3xl">
          A challenge looks like this
        </h2>
        <p className="mb-10 text-center text-sm text-muted-foreground">
          Fix the bug. Run the tests. Ship it.
        </p>

        <div className="overflow-hidden border border-border" style={{ background: "oklch(0.08 0 0)" }}>
          {/* Persona message */}
          <div className="border-b border-border bg-card/40 px-5 py-4">
            <PersonaHeader persona={PERSONA} size="sm" />
            <p className="mt-2 font-sans text-[13px] leading-relaxed text-foreground/90">
              {PERSONA.message}
            </p>
          </div>

          {/* Editor header */}
          <div
            className="flex items-center justify-between px-4 py-2.5"
            style={{ borderBottom: "1px solid oklch(0.26 0.005 265)" }}
          >
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs text-muted-foreground">utils.py</span>
              <span
                className="font-mono text-[10px] px-1.5 py-0.5"
                style={{
                  background: "oklch(0.20 0.04 145 / 0.5)",
                  color: "oklch(0.70 0.18 145)",
                }}
              >
                easy · python
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={onReset}
                className="font-mono text-[10px] text-muted-foreground transition-colors hover:text-foreground"
              >
                reset
              </button>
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
          </div>

          {/* Editor */}
          <CodeMirror
            value={code}
            theme={oneDark}
            extensions={EXTENSIONS}
            onChange={setCode}
            style={{ fontSize: "14px" }}
            basicSetup={{
              lineNumbers: true,
              foldGutter: false,
              highlightActiveLine: true,
              autocompletion: false,
            }}
          />

          {/* Output panel */}
          <div
            className="px-4 py-3 font-mono text-xs"
            style={{ borderTop: "1px solid oklch(0.26 0.005 265)", minHeight: "72px" }}
          >
            {runState === "idle" && (
              <p style={{ color: "oklch(0.42 0 0)" }}>
                ▶ Output — fix the bug above and hit Run
              </p>
            )}
            {runState === "running" && (
              <p className="flex items-center gap-2" style={{ color: "oklch(0.55 0 0)" }}>
                <Loader2 size={11} className="animate-spin" />
                running tests…
              </p>
            )}
            {runState === "done" && (
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center justify-between mb-1" style={{ color: "oklch(0.48 0 0)" }}>
                  <span>test results</span>
                  {results.length > 0 && (
                    <span style={{ color: allPassed ? "oklch(0.70 0.18 145)" : "oklch(0.72 0.16 25)" }}>
                      {results.filter((r) => r.passed).length} / {results.length} passed
                      {allPassed && " 🎉"}
                    </span>
                  )}
                </div>
                {runError && results.length === 0 && (
                  <div style={{ color: "oklch(0.72 0.16 25)" }}>✗ {runError}</div>
                )}
                {results.map((t) => (
                  <div key={t.name} style={{ color: t.passed ? "oklch(0.64 0.16 145)" : "oklch(0.72 0.16 25)" }}>
                    {t.passed ? "✓" : "✗"} {t.name}
                    {!t.passed && t.error ? ` — ${t.error}` : ""}
                    {!t.passed && !t.error && t.got !== undefined ? ` — got ${t.got}` : ""}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          This runs on a real execution server — not simulated.
        </p>
      </div>
    </section>
  );
}
