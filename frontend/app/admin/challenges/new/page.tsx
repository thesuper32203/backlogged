"use client";

import { useActionState, useState } from "react";
import { createChallenge, type ActionState } from "@/app/admin/challenges/actions";
import { EXAMPLE_CHALLENGE_JSON } from "@/lib/challenge-schema";

const initialState: ActionState = {};

export default function NewChallengePage() {
  const [state, formAction, pending] = useActionState(createChallenge, initialState);
  const [json, setJson] = useState("");

  return (
    <div>
      <h1 className="mb-1 font-sans text-xl font-semibold text-foreground">New challenge</h1>
      <p className="mb-6 font-mono text-xs text-muted-foreground">
        Paste the LLM-generated challenge JSON. It saves as a <span className="text-foreground">draft</span> you
        can preview and approve.
      </p>

      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <label htmlFor="json" className="font-mono text-xs text-muted-foreground">
            Challenge JSON
          </label>
          <button
            type="button"
            onClick={() => setJson(EXAMPLE_CHALLENGE_JSON)}
            className="font-mono text-xs text-orange underline underline-offset-2"
          >
            Load example
          </button>
        </div>

        <textarea
          id="json"
          name="json"
          value={json}
          onChange={(e) => setJson(e.target.value)}
          spellCheck={false}
          rows={24}
          placeholder='{ "title": "...", "test_cases": [...], "solution_code": "..." }'
          className="w-full resize-y rounded-lg border border-border bg-card p-4 font-mono text-xs leading-relaxed text-foreground focus:outline-none focus:ring-1 focus:ring-ring"
        />

        {state.error && (
          <p className="rounded border border-red-500/40 px-3 py-2 font-mono text-xs text-red-400">
            {state.error}
          </p>
        )}
        {state.errors && state.errors.length > 0 && (
          <ul className="rounded border border-red-500/40 px-3 py-2 font-mono text-xs text-red-400">
            {state.errors.map((e) => (
              <li key={e}>• {e}</li>
            ))}
          </ul>
        )}

        <button
          type="submit"
          disabled={pending}
          className="self-start bg-orange px-5 py-2.5 font-mono text-xs font-semibold text-orange-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save as draft"}
        </button>
      </form>
    </div>
  );
}
