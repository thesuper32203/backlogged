"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { publishAllDrafts } from "@/app/admin/challenges/actions";

export default function PublishAllDraftsButton({ count }: { count: number }) {
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();

  function run() {
    startTransition(async () => {
      await publishAllDrafts();
      setConfirm(false);
      router.refresh();
    });
  }

  if (count === 0) return null;

  return confirm ? (
    <span className="flex items-center gap-2">
      <button
        onClick={run}
        disabled={pending}
        className="bg-emerald-600 px-4 py-2 font-mono text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Publishing…" : `Confirm: publish ${count}`}
      </button>
      <button
        onClick={() => setConfirm(false)}
        disabled={pending}
        className="font-mono text-xs text-muted-foreground hover:text-foreground"
      >
        cancel
      </button>
    </span>
  ) : (
    <button
      onClick={() => setConfirm(true)}
      className="border border-emerald-500/50 px-4 py-2 font-mono text-xs font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/10"
    >
      Accept &amp; publish all drafts ({count})
    </button>
  );
}
