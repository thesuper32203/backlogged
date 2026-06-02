"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import GoogleButton from "@/components/auth/GoogleButton";
import GitHubButton from "@/components/auth/GitHubButton";

const PROBLEMS = [
  {
    id: "no-interviews",
    label: "I'm not getting interviews",
    sub: "Applying everywhere but not hearing back",
  },
  {
    id: "bomb-technical",
    label: "I bomb technical interviews",
    sub: "Get the call but freeze on coding rounds",
  },
  {
    id: "no-offer",
    label: "Final rounds — no offer",
    sub: "Strong interviews, but the offer never comes",
  },
  {
    id: "skill-gap",
    label: "I need to level up my skills",
    sub: "Want to be a stronger, more hireable engineer",
  },
  {
    id: "career-switch",
    label: "I'm switching careers into tech",
    sub: "Coming from a different field or background",
  },
];

const EXPERIENCE_OPTIONS = [
  { id: "0", label: "0 years", sub: "Student or bootcamp grad" },
  { id: "1-2", label: "1–2 years", sub: "Junior developer" },
  { id: "3-4", label: "3–4 years", sub: "Mid-level developer" },
  { id: "5-6", label: "5–6 years", sub: "Senior developer" },
  { id: "7+", label: "7+ years", sub: "Staff / Lead / Principal" },
];

const DOMAINS = [
  "Frontend",
  "Backend",
  "Full Stack",
  "AI / ML",
  "Fintech",
  "DevOps / Platform",
  "Mobile",
  "Security",
  "Data Engineering",
  "Logistics / Supply Chain",
  "Embedded / Systems",
  "Blockchain / Web3",
  "Developer Tooling",
  "Healthcare Tech",
  "Gaming",
];

const TOTAL_STEPS = 5;

interface StepProps {
  onNext: () => void;
  onBack: () => void;
}

function ProgressBar({ step }: { step: number }) {
  return (
    <div className="flex items-center gap-1.5 mb-10">
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "h-1 flex-1 transition-all duration-300",
            i < step ? "bg-orange" : "bg-border"
          )}
        />
      ))}
    </div>
  );
}

function StepLabel({ current, total }: { current: number; total: number }) {
  return (
    <p className="text-xs text-muted-foreground mb-2 font-mono">
      {current} / {total}
    </p>
  );
}

export default function OnboardingPage() {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [problem, setProblem] = useState("");
  const [experience, setExperience] = useState("");
  const [domains, setDomains] = useState<string[]>([]);

  function next() {
    setStep((s) => Math.min(s + 1, TOTAL_STEPS));
  }
  function back() {
    setStep((s) => Math.max(s - 1, 1));
  }

  function toggleDomain(d: string) {
    setDomains((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg">
        <a
          href="/"
          className="block mb-10 font-mono text-base font-semibold text-orange"
        >
          backlogged
        </a>

        <ProgressBar step={step} />

        {step === 1 && (
          <StepName
            value={name}
            onChange={setName}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 2 && (
          <StepProblem
            value={problem}
            onChange={setProblem}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 3 && (
          <StepExperience
            value={experience}
            onChange={setExperience}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 4 && (
          <StepDomains
            value={domains}
            toggle={toggleDomain}
            onNext={next}
            onBack={back}
          />
        )}
        {step === 5 && <StepAuth name={name} onBack={back} />}
      </div>
    </div>
  );
}

function StepName({
  value,
  onChange,
  onNext,
  onBack,
}: StepProps & { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <StepLabel current={1} total={TOTAL_STEPS} />
      <h2 className="text-2xl font-bold text-foreground mb-2">
        What&apos;s your name?
      </h2>
      <p className="text-muted-foreground mb-8 text-sm">
        We&apos;ll use this to personalize your experience.
      </p>
      <input
        type="text"
        autoFocus
        placeholder="First name"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && value.trim() && onNext()}
        className="w-full h-11 bg-secondary border border-border px-4 text-foreground placeholder:text-muted-foreground text-sm outline-none focus:border-orange transition-colors mb-6"
      />
      <NavButtons onNext={onNext} onBack={onBack} nextDisabled={!value.trim()} showBack={false} />
    </div>
  );
}

function StepProblem({
  value,
  onChange,
  onNext,
  onBack,
}: StepProps & { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <StepLabel current={2} total={TOTAL_STEPS} />
      <h2 className="text-2xl font-bold text-foreground mb-2">
        What&apos;s your biggest obstacle?
      </h2>
      <p className="text-muted-foreground mb-8 text-sm">
        Pick the one that feels most true right now.
      </p>
      <div className="flex flex-col gap-3 mb-8">
        {PROBLEMS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onChange(p.id)}
            className={cn(
              "text-left px-4 py-3.5 border transition-colors",
              value === p.id
                ? "border-orange bg-orange/5"
                : "border-border bg-secondary hover:border-muted-foreground"
            )}
          >
            <p className="text-sm font-medium text-foreground">{p.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{p.sub}</p>
          </button>
        ))}
      </div>
      <NavButtons onNext={onNext} onBack={onBack} nextDisabled={!value} />
    </div>
  );
}

function StepExperience({
  value,
  onChange,
  onNext,
  onBack,
}: StepProps & { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <StepLabel current={3} total={TOTAL_STEPS} />
      <h2 className="text-2xl font-bold text-foreground mb-2">
        How much experience do you have?
      </h2>
      <p className="text-muted-foreground mb-8 text-sm">
        Years of professional software engineering experience.
      </p>
      <div className="flex flex-col gap-3 mb-8">
        {EXPERIENCE_OPTIONS.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => onChange(e.id)}
            className={cn(
              "text-left px-4 py-3.5 border transition-colors",
              value === e.id
                ? "border-orange bg-orange/5"
                : "border-border bg-secondary hover:border-muted-foreground"
            )}
          >
            <p className="text-sm font-medium text-foreground">{e.label}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{e.sub}</p>
          </button>
        ))}
      </div>
      <NavButtons onNext={onNext} onBack={onBack} nextDisabled={!value} />
    </div>
  );
}

function StepDomains({
  value,
  toggle,
  onNext,
  onBack,
}: StepProps & { value: string[]; toggle: (d: string) => void }) {
  return (
    <div>
      <StepLabel current={4} total={TOTAL_STEPS} />
      <h2 className="text-2xl font-bold text-foreground mb-2">
        What domains interest you?
      </h2>
      <p className="text-muted-foreground mb-8 text-sm">
        Pick as many as you like — we&apos;ll surface relevant challenges.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-8">
        {DOMAINS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => toggle(d)}
            className={cn(
              "px-3 py-2.5 text-sm border transition-colors text-left font-medium",
              value.includes(d)
                ? "border-orange bg-orange/5 text-foreground"
                : "border-border bg-secondary text-muted-foreground hover:border-muted-foreground hover:text-foreground"
            )}
          >
            {d}
          </button>
        ))}
      </div>
      <NavButtons onNext={onNext} onBack={onBack} nextDisabled={value.length === 0} />
    </div>
  );
}

function StepAuth({ name, onBack }: { name: string; onBack: () => void }) {
  return (
    <div>
      <StepLabel current={5} total={TOTAL_STEPS} />
      <h2 className="text-2xl font-bold text-foreground mb-2">
        {name ? `Almost there, ${name}.` : "Almost there."}
      </h2>
      <p className="text-muted-foreground mb-8 text-sm">
        Create your account to save your progress and start fixing real bugs.
      </p>
      <div className="flex flex-col gap-3 mb-8">
        <GitHubButton label="Continue with GitHub" />
        <GoogleButton label="Continue with Google" />
      </div>
      <button
        type="button"
        onClick={onBack}
        className="text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        ← Back
      </button>
    </div>
  );
}

function NavButtons({
  onNext,
  onBack,
  nextDisabled,
  showBack = true,
}: {
  onNext: () => void;
  onBack: () => void;
  nextDisabled: boolean;
  showBack?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      {showBack ? (
        <button
          type="button"
          onClick={onBack}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          ← Back
        </button>
      ) : (
        <span />
      )}
      <button
        type="button"
        onClick={onNext}
        disabled={nextDisabled}
        className={cn(
          "inline-flex items-center justify-center h-10 px-6 text-sm font-medium transition-opacity",
          nextDisabled
            ? "bg-orange/40 text-orange-foreground cursor-not-allowed"
            : "bg-orange text-orange-foreground hover:opacity-90"
        )}
      >
        Continue →
      </button>
    </div>
  );
}
