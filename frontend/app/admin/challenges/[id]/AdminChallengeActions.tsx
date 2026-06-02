"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setChallengeStatus, deleteChallenge } from "@/app/admin/challenges/actions";

type Status = "draft" | "approved" | "published";

export default function AdminChallengeActions({ id, status }: { id: string; status: Status }) {
  const [pending, startTransition] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const router = useRouter();

  function change(next: Status) {
    startTransition(async () => {
      await setChallengeStatus(id, next);
      router.refresh();
    });
  }

  function remove() {
    startTransition(async () => {
      await deleteChallenge(id);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status !== "published" && (
        <button
          onClick={() => change("published")}
          disabled={pending}
          className="bg-emerald-600 px-4 py-2 font-mono text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          Approve &amp; publish
        </button>
      )}
      {status === "draft" && (
        <button
          onClick={() => change("approved")}
          disabled={pending}
          className="border border-sky-500/50 px-4 py-2 font-mono text-xs font-semibold text-sky-400 transition-colors hover:bg-sky-500/10 disabled:opacity-50"
        >
          Mark approved
        </button>
      )}
      {status === "published" && (
        <button
          onClick={() => change("draft")}
          disabled={pending}
          className="border border-border px-4 py-2 font-mono text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          Unpublish (back to draft)
        </button>
      )}

      {confirmDelete ? (
        <span className="flex items-center gap-2">
          <button
            onClick={remove}
            disabled={pending}
            className="bg-red-600 px-4 py-2 font-mono text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            Confirm delete
          </button>
          <button
            onClick={() => setConfirmDelete(false)}
            className="font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            cancel
          </button>
        </span>
      ) : (
        <button
          onClick={() => setConfirmDelete(true)}
          disabled={pending}
          className="ml-auto border border-red-500/40 px-4 py-2 font-mono text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/10 disabled:opacity-50"
        >
          Delete
        </button>
      )}
    </div>
  );
}
