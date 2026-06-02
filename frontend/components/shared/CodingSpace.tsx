"use client";

import { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Check,
  X,
  Loader2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import CodeMirror from "@uiw/react-codemirror";
import { oneDark } from "@codemirror/theme-one-dark";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { EditorView } from "@codemirror/view";
import AppHeader from "@/components/dashboard/AppHeader";
import PersonaHeader from "@/components/shared/PersonaHeader";
import { submitReview, runCode, resetReviews } from "@/lib/reviews";
import { MAX_REVIEWS, type ChallengeDetail, type Difficulty, type TestResult } from "@/lib/challenges";

const difficultyDots: Record<Difficulty, string> = {
  easy: "●○○",
  medium: "●●○",
  hard: "●●●",
};

function languageExtension(language: string, fileName: string) {
  const lang = language.toLowerCase();
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (lang === "python" || ext === "py") return python();
  if (lang === "typescript" || ext === "ts" || ext === "tsx")
    return javascript({ jsx: ext === "tsx", typescript: true });
  return javascript({ jsx: true });
}

interface Attempt {
  allPassed: boolean;
  feedback?: string;
  testResults: TestResult[];
  error?: string;
  kind: "submit" | "review";
}

interface Props {
  challenge: ChallengeDetail;
  username: string;
  reviewsUsed: number;
}

export default function CodingSpace({ challenge, username, reviewsUsed: initialUsed }: Props) {
  const [panelOpen, setPanelOpen] = useState(true);
  const [code, setCode] = useState(challenge.brokenCode);
  const [loading, setLoading] = useState<"submit" | "review" | "reset" | null>(null);
  const [reviewsUsed, setReviewsUsed] = useState(initialUsed);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [lastSubmitFailed, setLastSubmitFailed] = useState(false);

  const { persona } = challenge;
  const remaining = Math.max(0, MAX_REVIEWS - reviewsUsed);
  const solved = attempts.some((a) => a.allPassed);

  const extensions = useMemo(
    () => [EditorView.lineWrapping, languageExtension(challenge.language, challenge.fileName)],
    [challenge.language, challenge.fileName]
  );

  const onSubmit = useCallback(async () => {
    if (loading) return;
    setLoading("submit");
    try {
      const r = await runCode(challenge.id, code);
      setAttempts((prev) => [
        ...prev,
        { allPassed: r.allPassed, testResults: r.testResults, error: r.error, kind: "submit" },
      ]);
      setLastSubmitFailed(!r.allPassed);
    } finally {
      setLoading(null);
    }
  }, [challenge.id, code, loading]);

  const onReview = useCallback(async () => {
    if (remaining <= 0 || loading || !lastSubmitFailed) return;
    setLoading("review");
    try {
      const r = await submitReview(challenge.id, code);
      setAttempts((prev) => [
        ...prev,
        { allPassed: r.allPassed, feedback: r.feedback, testResults: r.testResults, error: r.error, kind: "review" },
      ]);
      if (typeof r.reviewsUsed === "number" && r.reviewsUsed > 0) setReviewsUsed(r.reviewsUsed);
      setLastSubmitFailed(!r.allPassed);
    } finally {
      setLoading(null);
    }
  }, [challenge.id, code, remaining, loading, lastSubmitFailed]);

  const onReset = useCallback(async () => {
    setCode(challenge.brokenCode);
    setLoading("reset");
    await resetReviews(challenge.id);
    setReviewsUsed(0);
    setAttempts([]);
    setLastSubmitFailed(false);
    setLoading(null);
  }, [challenge.id, challenge.brokenCode]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      <AppHeader mode="auth" username={username} />

      <div className="flex flex-1 overflow-hidden">
        {/* Left: brief + coaching thread */}
        <aside
          className={`flex shrink-0 flex-col overflow-hidden border-r border-border transition-all duration-200 ${
            panelOpen ? "w-[400px]" : "w-[40px]"
          }`}
        >
          {panelOpen ? (
            <>
              <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                <Link
                  href={`/app/challenges/${challenge.id}`}
                  className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  ← back to ticket
                </Link>
                <button
                  onClick={() => setPanelOpen(false)}
                  className="text-muted-foreground transition-colors hover:text-foreground"
                  title="Hide panel"
                >
                  <ChevronLeft size={14} />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
                <div>
                  <div className="mb-3 flex items-center gap-2 font-mono text-xs text-muted-foreground">
                    <span title={challenge.difficulty}>{difficultyDots[challenge.difficulty]}</span>
                    <span>{challenge.difficulty}</span>
                    <span>·</span>
                    <span>{challenge.language}</span>
                  </div>
                  <h1 className="mb-3 font-sans text-sm font-semibold leading-snug text-foreground">
                    {challenge.title}
                  </h1>
                  <div className="rounded-lg border border-border bg-card p-3">
                    <PersonaHeader persona={persona} size="sm" />
                    <p className="mt-2 font-sans text-[13px] leading-relaxed text-foreground/90 whitespace-pre-wrap">
                      {persona.message}
                    </p>
                  </div>
                </div>

                <Section title="The bug">
                  <p className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-foreground/90">
                    {challenge.description}
                  </p>
                </Section>

                <Section title="Expected behavior">
                  <p className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-foreground/90">
                    {challenge.expectedBehavior}
                  </p>
                </Section>

                {challenge.acceptanceCriteria.length > 0 && (
                  <Section title="Acceptance criteria">
                    <ul className="flex flex-col gap-1.5">
                      {challenge.acceptanceCriteria.map((c) => (
                        <li key={c} className="flex items-start gap-2 font-sans text-[13px] leading-relaxed text-foreground/80">
                          <span className="mt-0.5 inline-block h-3 w-3 shrink-0 rounded-sm border border-muted-foreground/40" />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}

                {challenge.constraints.length > 0 && (
                  <Section title="Constraints">
                    <ul className="flex flex-col gap-1.5">
                      {challenge.constraints.map((c) => (
                        <li key={c} className="flex items-start gap-2 font-sans text-[13px] leading-relaxed text-amber-500/90">
                          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}

                {/* Coaching thread */}
                {attempts.length > 0 && (
                  <Section title="Feedback">
                    <div className="flex flex-col gap-4">
                      {attempts.map((a, i) => (
                        <CoachReply key={i} attempt={a} index={i + 1} personaName={persona.name} />
                      ))}
                    </div>
                  </Section>
                )}
              </div>

              <div className="border-t border-border p-4">
                <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                  <span>Reviews: {reviewsUsed} / {MAX_REVIEWS}</span>
                  <button
                    type="button"
                    onClick={onReset}
                    disabled={!!loading}
                    className="inline-flex items-center gap-1 transition-colors hover:text-foreground disabled:opacity-50"
                    title="Reset code and clear attempts"
                  >
                    {loading === "reset" ? <Loader2 size={11} className="animate-spin" /> : <RotateCcw size={11} />}
                    Reset
                  </button>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={onSubmit}
                    disabled={!!loading || solved}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 border border-border bg-background px-4 py-2 font-mono text-xs font-semibold text-foreground transition-opacity hover:opacity-80 disabled:opacity-50"
                  >
                    {loading === "submit" ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                    {solved ? "Solved" : "Submit"}
                  </button>
                  <button
                    type="button"
                    onClick={onReview}
                    disabled={!!loading || !lastSubmitFailed || remaining <= 0}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 bg-orange px-4 py-2 font-mono text-xs font-semibold text-orange-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
                    title={!lastSubmitFailed ? "Submit first to unlock review" : remaining <= 0 ? "No reviews left" : ""}
                  >
                    {loading === "review" ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    {remaining <= 0 ? "No reviews left" : "Review"}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <button
              onClick={() => setPanelOpen(true)}
              className="flex h-full w-full flex-col items-center gap-2 pt-3 text-muted-foreground transition-colors hover:text-foreground"
              title="Show panel"
            >
              <ChevronRight size={14} />
            </button>
          )}
        </aside>

        {/* Right: editor */}
        <main className="flex flex-1 flex-col overflow-hidden">
          <div className="flex items-stretch border-b border-border bg-background">
            <div className="flex items-center gap-1.5 border-r border-border border-b-2 border-b-orange bg-[#282c34] px-3 py-2.5 font-mono text-xs text-white">
              {challenge.fileName}
            </div>
          </div>
          <div className="flex-1 overflow-hidden">
            <CodeMirror
              value={code}
              theme={oneDark}
              extensions={extensions}
              onChange={setCode}
              style={{ height: "100%", fontSize: "16px" }}
              height="100%"
              basicSetup={{
                lineNumbers: true,
                foldGutter: true,
                highlightActiveLine: true,
                highlightActiveLineGutter: true,
                autocompletion: false,
              }}
            />
          </div>
        </main>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

function CoachReply({ attempt, index, personaName }: { attempt: Attempt; index: number; personaName: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
          {attempt.kind === "review" ? "Review" : "Submit"} {index}
        </span>
        <span
          className={`inline-flex items-center gap-1 font-mono text-[11px] ${
            attempt.allPassed ? "text-emerald-400" : "text-amber-400"
          }`}
        >
          {attempt.allPassed ? <Check size={12} /> : <X size={12} />}
          {attempt.allPassed ? "all tests pass" : "not there yet"}
        </span>
      </div>

      {attempt.testResults.length > 0 && (
        <ul className="mb-2 flex flex-col gap-1">
          {attempt.testResults.map((t) => (
            <li key={t.name} className="flex items-start gap-1.5 font-mono text-[11px] leading-relaxed">
              {t.passed ? (
                <Check size={11} className="mt-0.5 shrink-0 text-emerald-500" />
              ) : (
                <X size={11} className="mt-0.5 shrink-0 text-red-500" />
              )}
              <span className={t.passed ? "text-emerald-400/90" : "text-foreground/80"}>
                {t.name}
                {!t.passed && t.error ? ` — ${t.error}` : ""}
                {!t.passed && !t.error && t.got !== undefined ? ` — got ${t.got}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}

      {attempt.error && attempt.testResults.length === 0 && (
        <p className="mb-2 font-mono text-[11px] text-red-400">{attempt.error}</p>
      )}

      {attempt.kind === "review" && (
        <div className="mt-2 border-t border-border pt-2">
          <span className="mb-1 block font-mono text-[10px] text-orange">Coach · re: {personaName}</span>
          <p className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-foreground/90">
            {attempt.feedback ?? "Not available"}
          </p>
        </div>
      )}
    </div>
  );
}
