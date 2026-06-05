"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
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
  image?: string;
  reviewsUsed: number;
  // Pre-onboarding "try it" mode: no auth, no AI review, success routes to /onboarding.
  isPublic?: boolean;
}

export default function CodingSpace({
  challenge,
  username,
  image,
  reviewsUsed: initialUsed,
  isPublic = false,
}: Props) {
  const router = useRouter();
  const [panelOpen, setPanelOpen] = useState(true);
  const [code, setCode] = useState(challenge.brokenCode);
  const [loading, setLoading] = useState<"submit" | "review" | "reset" | null>(null);
  const [reviewsUsed, setReviewsUsed] = useState(initialUsed);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [lastSubmitFailed, setLastSubmitFailed] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const terminalBodyRef = useRef<HTMLDivElement>(null);

  const { persona } = challenge;
  const remaining = Math.max(0, MAX_REVIEWS - reviewsUsed);
  const solved = attempts.some((a) => a.allPassed);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [recommendation, setRecommendation] = useState<{
    id: string;
    title: string;
    difficulty: Difficulty;
    domainName: string;
  } | null | undefined>(undefined);

  useEffect(() => {
    if (solved) setShowSuccess(true);
  }, [solved]);

  useEffect(() => {
    if (!solved || isPublic) return;
    fetch(`/api/challenges/recommend?challengeId=${challenge.id}`)
      .then((r) => r.json())
      .then((data) => setRecommendation(data ?? null))
      .catch(() => setRecommendation(null));
    const t = setTimeout(() => setShowModal(true), 1300);
    return () => clearTimeout(t);
  }, [solved, isPublic, challenge.id]);

  useEffect(() => {
    if (terminalOpen && terminalBodyRef.current) {
      terminalBodyRef.current.scrollTop = terminalBodyRef.current.scrollHeight;
    }
  }, [attempts, terminalOpen]);

  // In the public try-it flow, a passing run sends the visitor into onboarding.
  useEffect(() => {
    if (!isPublic || !solved) return;
    const t = setTimeout(() => router.push("/onboarding"), 2500);
    return () => clearTimeout(t);
  }, [isPublic, solved, router]);

  const extensions = useMemo(
    () => [EditorView.lineWrapping, languageExtension(challenge.language, challenge.fileName)],
    [challenge.language, challenge.fileName]
  );

  const onSubmit = useCallback(async () => {
    if (loading) return;
    setLoading("submit");
    try {
      const r = await runCode(challenge.id, code, isPublic);
      setAttempts((prev) => [
        ...prev,
        { allPassed: r.allPassed, testResults: r.testResults, error: r.error, kind: "submit" },
      ]);
      setLastSubmitFailed(!r.allPassed);
      setTerminalOpen(true);
    } finally {
      setLoading(null);
    }
  }, [challenge.id, code, loading, isPublic]);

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
      setTerminalOpen(true);
    } finally {
      setLoading(null);
    }
  }, [challenge.id, code, remaining, loading, lastSubmitFailed]);

  const onReset = useCallback(async () => {
    setCode(challenge.brokenCode);
    setAttempts([]);
    setLastSubmitFailed(false);
    if (isPublic) return;
    setLoading("reset");
    await resetReviews(challenge.id);
    setReviewsUsed(0);
    setLoading(null);
  }, [challenge.id, challenge.brokenCode, isPublic]);

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background">
      {showSuccess && <SuccessOverlay />}
      {showModal && (
        <RecommendationModal
          recommendation={recommendation}
          onContinue={() => {
            if (recommendation) router.push(`/app/challenges/${recommendation.id}/code`);
          }}
          onDashboard={() => router.push("/app")}
        />
      )}
      <AppHeader mode={isPublic ? "public" : "auth"} username={username} image={image} />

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
                  href={isPublic ? "/" : `/app/challenges/${challenge.id}`}
                  className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
                >
                  {isPublic ? "← home" : "← back to ticket"}
                </Link>
                <button
                  onClick={() => setPanelOpen(false)}
                  className="text-muted-foreground transition-colors hover:text-foreground"
                  title="Hide panel"
                >
                  <ChevronLeft size={14} />
                </button>
              </div>

              <div className="themed-scroll flex flex-1 flex-col gap-6 overflow-y-auto px-5 py-5">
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

              </div>

              <div className="border-t border-border p-4">
                {isPublic && solved ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2 font-mono text-xs text-emerald-400">
                      <Check size={14} />
                      Nice — you fixed it. Taking you to onboarding…
                    </div>
                    <Link
                      href="/onboarding"
                      className="inline-flex items-center justify-center gap-1.5 bg-orange px-4 py-2 font-mono text-xs font-semibold text-orange-foreground transition-opacity hover:opacity-90"
                    >
                      Continue →
                    </Link>
                  </div>
                ) : (
                  <>
                    <div className="mb-2 flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                      {isPublic ? (
                        <span>Free try — no account needed</span>
                      ) : (
                        <span>Reviews: {reviewsUsed} / {MAX_REVIEWS}</span>
                      )}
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
                      {!isPublic && (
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
                      )}
                    </div>
                  </>
                )}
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

          {/* Terminal panel */}
          <div
            className={`flex flex-col border-t border-border bg-[#1a1d23] transition-[height] duration-300 ease-in-out ${
              terminalOpen ? "h-64" : "h-8"
            }`}
          >
            <button
              type="button"
              onClick={() => setTerminalOpen((o) => !o)}
              className="flex w-full shrink-0 items-center justify-between px-3 py-1.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:text-foreground"
            >
              <span className="flex items-center gap-2">
                <span className="text-orange">▶</span>
                Output
                {loading && (
                  <span className="flex items-center gap-1 normal-case text-muted-foreground">
                    <Loader2 size={10} className="animate-spin" />
                    running…
                  </span>
                )}
                {!loading && attempts.length > 0 && (
                  <span
                    className={
                      attempts[attempts.length - 1].allPassed
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }
                  >
                    ·{" "}
                    {attempts[attempts.length - 1].allPassed
                      ? "passed"
                      : "failed"}
                  </span>
                )}
              </span>
              <ChevronDown
                size={12}
                className={`transition-transform duration-200 ${terminalOpen ? "rotate-180" : ""}`}
              />
            </button>

            {terminalOpen && (
              <div
                ref={terminalBodyRef}
                className="themed-scroll flex-1 overflow-y-auto p-3 font-mono text-xs"
              >
                {attempts.length === 0 && !loading && (
                  <p className="text-muted-foreground">No output yet — hit Submit to run tests.</p>
                )}
                {attempts.map((a, i) => (
                  <TerminalAttempt
                    key={i}
                    attempt={a}
                    index={i + 1}
                    personaName={persona.name}
                  />
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

const difficultyDotsFull: Record<string, string> = {
  easy: "●○○",
  medium: "●●○",
  hard: "●●●",
};

function RecommendationModal({
  recommendation,
  onContinue,
  onDashboard,
}: {
  recommendation: { id: string; title: string; difficulty: string; domainName: string } | null | undefined;
  onContinue: () => void;
  onDashboard: () => void;
}) {
  const loading = recommendation === undefined;
  const empty = recommendation === null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-sm border border-border bg-background shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <div className="border-b border-border px-5 py-4">
          <p className="font-mono text-[10px] uppercase tracking-widest text-emerald-400">
            ✓ Challenge complete
          </p>
          <h2 className="mt-1 font-sans text-base font-semibold text-foreground">
            {empty ? "Sector cleared!" : "Up next in your sector"}
          </h2>
        </div>

        <div className="px-5 py-4">
          {loading && (
            <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
              <Loader2 size={12} className="animate-spin" />
              Finding your next challenge…
            </div>
          )}

          {empty && (
            <p className="font-sans text-sm text-muted-foreground">
              You've finished all available challenges in this sector. Check the dashboard for more.
            </p>
          )}

          {recommendation && (
            <div className="rounded-sm border border-border bg-card p-3">
              <div className="mb-1.5 flex items-center gap-2 font-mono text-[10px] text-muted-foreground">
                <span>{difficultyDotsFull[recommendation.difficulty] ?? "●○○"}</span>
                <span>{recommendation.difficulty}</span>
                <span>·</span>
                <span className="text-foreground/60">{recommendation.domainName}</span>
              </div>
              <p className="font-sans text-sm font-medium text-foreground leading-snug">
                {recommendation.title}
              </p>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-border px-5 py-4">
          <button
            type="button"
            onClick={onDashboard}
            className="inline-flex flex-1 items-center justify-center border border-border bg-background px-4 py-2 font-mono text-xs font-semibold text-foreground transition-opacity hover:opacity-80"
          >
            Dashboard
          </button>
          {recommendation && (
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex flex-1 items-center justify-center gap-1.5 bg-orange px-4 py-2 font-mono text-xs font-semibold text-orange-foreground transition-opacity hover:opacity-90"
            >
              Start challenge <ChevronRight size={12} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function SuccessOverlay() {
  return (
    <div className="success-glow-overlay pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      <div className="success-check-icon flex h-28 w-28 items-center justify-center rounded-full border-2 border-emerald-400/70 bg-emerald-500/15 shadow-[0_0_40px_8px_rgba(52,211,153,0.25)]">
        <Check size={52} className="text-emerald-400" strokeWidth={2.5} />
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

function TerminalAttempt({
  attempt,
  index,
  personaName,
}: {
  attempt: Attempt;
  index: number;
  personaName: string;
}) {
  return (
    <div className="mb-4">
      <div className="mb-1 flex items-center gap-2 text-muted-foreground">
        <span className="select-none">$</span>
        <span className="text-foreground/50">
          {attempt.kind === "review" ? "review" : "run"} #{index}
        </span>
        <span
          className={
            attempt.allPassed ? "text-emerald-400" : "text-amber-400"
          }
        >
          {attempt.allPassed ? "✓ all tests passed" : "✗ tests failed"}
        </span>
      </div>

      {attempt.testResults.map((t) => (
        <div
          key={t.name}
          className={`ml-4 flex items-start gap-2 leading-relaxed ${
            t.passed ? "text-emerald-400/80" : "text-red-400/90"
          }`}
        >
          <span className="shrink-0">{t.passed ? "✓" : "✗"}</span>
          <span>
            {t.name}
            {!t.passed && t.error ? ` — ${t.error}` : ""}
            {!t.passed && !t.error && t.got !== undefined ? ` — got ${t.got}` : ""}
          </span>
        </div>
      ))}

      {attempt.error && attempt.testResults.length === 0 && (
        <div className="ml-4 text-red-400">{attempt.error}</div>
      )}

      {attempt.kind === "review" && attempt.feedback && (
        <div className="ml-4 mt-2 border-l-2 border-orange/40 pl-3">
          <span className="mb-0.5 block text-[10px] uppercase tracking-widest text-orange">
            Coach · {personaName}
          </span>
          <p className="whitespace-pre-wrap font-sans text-[12px] leading-relaxed text-foreground/80">
            {attempt.feedback}
          </p>
        </div>
      )}
    </div>
  );
}
