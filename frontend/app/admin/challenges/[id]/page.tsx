import { notFound } from "next/navigation";
import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import PersonaHeader from "@/components/shared/PersonaHeader";
import AdminChallengeActions from "@/app/admin/challenges/[id]/AdminChallengeActions";
import { asStringArray, type PersonaLevel, type TestCase } from "@/lib/challenges";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function AdminChallengeDetail({ params }: Props) {
  const { id } = await params;
  const db = createAdminClient();

  const [{ data: row }, { data: sol }] = await Promise.all([
    db.from("challenges").select("*").eq("id", id).single(),
    db.from("challenge_solutions").select("solution_code").eq("challenge_id", id).single(),
  ]);

  if (!row) notFound();

  const criteria = asStringArray(row.acceptance_criteria);
  const constraints = asStringArray(row.constraints);
  const testCases = (row.test_cases as unknown as TestCase[]) ?? [];

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/challenges"
        className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
      >
        ← All challenges
      </Link>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-sans text-xl font-semibold text-foreground">{row.title}</h1>
          <div className="mt-1 font-mono text-xs text-muted-foreground">
            {row.language} · {row.difficulty} · status:{" "}
            <span className="text-foreground">{row.status}</span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/admin/challenges/${row.id}/edit`}
            className="border border-orange/50 px-3 py-1.5 font-mono text-xs text-orange transition-colors hover:bg-orange/10"
          >
            Edit fields
          </Link>
          <Link
            href={`/app/challenges/${row.id}/code`}
            className="border border-border px-3 py-1.5 font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            Test in editor ↗
          </Link>
        </div>
      </div>

      <AdminChallengeActions id={row.id} status={row.status as "draft" | "approved" | "published"} />

      <div className="rounded-lg border border-border bg-card p-4">
        <PersonaHeader
          persona={{
            name: row.persona_name,
            level: row.persona_level as PersonaLevel,
            channel: row.persona_channel,
            message: row.persona_message,
          }}
        />
        <p className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground/90">
          {row.persona_message}
        </p>
      </div>

      <Field label="Description">{row.description}</Field>
      <Field label="Expected behavior">{row.expected_behavior}</Field>

      {criteria.length > 0 && (
        <Field label="Acceptance criteria">
          <ul className="list-disc pl-5">
            {criteria.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Field>
      )}
      {constraints.length > 0 && (
        <Field label="Constraints">
          <ul className="list-disc pl-5">
            {constraints.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </Field>
      )}

      <CodeBlock label={`Broken code · ${row.file_name}`}>{row.broken_code}</CodeBlock>

      <Field label={`Test cases · entry: ${row.entry_function}()`}>
        <pre className="overflow-x-auto rounded border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground/90">
          {JSON.stringify(testCases, null, 2)}
        </pre>
      </Field>

      <CodeBlock label="Reference solution (hidden from users)">
        {sol?.solution_code ?? "— no solution stored —"}
      </CodeBlock>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </h2>
      <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-foreground/90">
        {children}
      </div>
    </section>
  );
}

function CodeBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </h2>
      <pre className="overflow-x-auto rounded border border-border bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground/90">
        {children}
      </pre>
    </section>
  );
}
