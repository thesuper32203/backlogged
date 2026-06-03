"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { updateChallenge, type ActionState } from "@/app/admin/challenges/actions";
import { asStringArray } from "@/lib/challenges";
import { PERSONA_NAMES, levelForPersona } from "@/lib/personas";

const DIFFICULTIES = ["easy", "medium", "hard"] as const;
const LEVELS = ["intern", "junior", "mid", "senior"] as const;

type Row = {
  id: string;
  title: string;
  description: string;
  expected_behavior: string;
  acceptance_criteria: unknown;
  constraints: unknown;
  difficulty: string;
  language: string;
  file_name: string;
  entry_function: string;
  persona_name: string;
  persona_level: string;
  persona_channel: string;
  persona_message: string;
};

export default function EditChallengeForm({ challenge: row }: { challenge: Row }) {
  const router = useRouter();
  const [fields, setFields] = useState({
    title: row.title ?? "",
    description: row.description ?? "",
    expected_behavior: row.expected_behavior ?? "",
    acceptance_criteria: asStringArray(row.acceptance_criteria).join("\n"),
    constraints: asStringArray(row.constraints).join("\n"),
    difficulty: row.difficulty ?? "easy",
    language: row.language ?? "",
    file_name: row.file_name ?? "",
    entry_function: row.entry_function ?? "",
    persona_name: row.persona_name ?? "",
    persona_level: row.persona_level ?? "junior",
    persona_channel: row.persona_channel ?? "",
    persona_message: row.persona_message ?? "",
  });

  const boundAction = updateChallenge.bind(null, row.id);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(boundAction, {});

  function set(key: keyof typeof fields) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setFields((prev) => ({ ...prev, [key]: e.target.value }));
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={`/admin/challenges/${row.id}`}
        className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        ← Back to challenge
      </Link>

      <h1 className="font-sans text-xl font-semibold text-foreground">Edit challenge</h1>

      <form action={formAction} className="flex flex-col gap-6">
        <Section label="Meta">
          <Field label="Title">
            <input name="title" value={fields.title} onChange={set("title")} className={INPUT} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Difficulty">
              <select name="difficulty" value={fields.difficulty} onChange={set("difficulty")} className={INPUT}>
                {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label="Language">
              <input name="language" value={fields.language} onChange={set("language")} className={INPUT} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="File name">
              <input name="file_name" value={fields.file_name} onChange={set("file_name")} className={INPUT} />
            </Field>
            <Field label="Entry function">
              <input name="entry_function" value={fields.entry_function} onChange={set("entry_function")} className={INPUT} />
            </Field>
          </div>
        </Section>

        <Section label="Persona">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name">
              <select
                name="persona_name"
                value={fields.persona_name}
                onChange={(e) =>
                  setFields((prev) => ({
                    ...prev,
                    persona_name: e.target.value,
                    persona_level: levelForPersona(e.target.value),
                  }))
                }
                className={INPUT}
              >
                {PERSONA_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
            <Field label="Level">
              <select name="persona_level" value={fields.persona_level} onChange={set("persona_level")} className={INPUT}>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Channel">
            <input name="persona_channel" value={fields.persona_channel} onChange={set("persona_channel")} className={INPUT} />
          </Field>
          <Field label="Message">
            <textarea name="persona_message" value={fields.persona_message} onChange={set("persona_message")} rows={4} className={TEXTAREA} />
          </Field>
        </Section>

        <Section label="Challenge content">
          <Field label="Description">
            <textarea name="description" value={fields.description} onChange={set("description")} rows={6} className={TEXTAREA} />
          </Field>
          <Field label="Expected behavior">
            <textarea name="expected_behavior" value={fields.expected_behavior} onChange={set("expected_behavior")} rows={4} className={TEXTAREA} />
          </Field>
          <Field label="Acceptance criteria (one per line)">
            <textarea name="acceptance_criteria" value={fields.acceptance_criteria} onChange={set("acceptance_criteria")} rows={4} className={TEXTAREA} />
          </Field>
          <Field label="Constraints (one per line)">
            <textarea name="constraints" value={fields.constraints} onChange={set("constraints")} rows={3} className={TEXTAREA} />
          </Field>
        </Section>

        {state.error && (
          <p className="rounded border border-red-500/40 px-3 py-2 font-mono text-xs text-red-400">
            {state.error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="bg-orange px-5 py-2.5 font-mono text-xs font-semibold text-orange-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save changes"}
          </button>
          <button
            type="button"
            onClick={() => router.back()}
            className="font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

const INPUT =
  "w-full rounded border border-border bg-card px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring";
const TEXTAREA = `${INPUT} resize-y leading-relaxed`;

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card/40 p-5">
      <h2 className="mb-4 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </h2>
      <div className="flex flex-col gap-4">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-mono text-[11px] text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
