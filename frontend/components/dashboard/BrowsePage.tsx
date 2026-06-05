"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import ChallengeRow from "@/components/shared/ChallengeRow";
import AppHeader from "@/components/dashboard/AppHeader";
import { filterAndSort, type ChallengeSummary, type TaxonomyRef } from "@/lib/challenges";

const PAGE_SIZE = 12;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "easiest", label: "Easiest first" },
  { value: "hardest", label: "Hardest first" },
] as const;

const SELECT_CLASS =
  "border border-border bg-background font-mono text-xs text-foreground px-2 py-1 focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer";

interface BrowsePageProps {
  mode: "auth" | "public";
  username?: string;
  image?: string;
  challenges: ChallengeSummary[];
  domains: TaxonomyRef[];
  types: TaxonomyRef[];
  /** Slug of the problem type this page is locked to (type landing pages). */
  currentType?: string;
}

export default function BrowsePage({
  mode,
  username,
  image,
  challenges,
  domains,
  types,
  currentType,
}: BrowsePageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const hideCompleted = searchParams.get("hide_completed") === "true";
  const sort = searchParams.get("sort") ?? "newest";
  const domain = searchParams.get("domain") ?? "";
  const language = searchParams.get("lang") ?? "";

  const languages = Array.from(new Set(challenges.map((c) => c.language))).sort();

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const basePath = mode === "auth" ? "/app/challenges" : "/challenges";

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      router.replace(`?${params.toString()}`, { scroll: false });
      setVisibleCount(PAGE_SIZE);
    },
    [router, searchParams]
  );

  // Type filter navigates to a dedicated page (or back to the full list).
  const onTypeChange = useCallback(
    (slug: string) => {
      router.push(slug ? `${basePath}/type/${slug}` : basePath);
    },
    [router, basePath]
  );

  const allFiltered = filterAndSort(challenges, { hideCompleted, sort, domain, language });
  const visible = allFiltered.slice(0, visibleCount);
  const hasMore = visibleCount < allFiltered.length;

  const heading = currentType
    ? types.find((t) => t.slug === currentType)?.name ?? "Challenges"
    : "Challenges";

  function cardHref(id: string) {
    return mode === "auth" ? `/app/challenges/${id}` : `/challenges/${id}`;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader
        mode={mode}
        username={mode === "auth" ? username : undefined}
        image={mode === "auth" ? image : undefined}
      />

      <main className="mx-auto w-full max-w-[960px] flex-1 px-6 py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <h1 className="font-mono text-sm font-semibold text-foreground">{heading}</h1>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by domain"
              value={domain}
              onChange={(e) => setParam("domain", e.target.value || null)}
              className={SELECT_CLASS}
            >
              <option value="">All domains</option>
              {domains.map((d) => (
                <option key={d.slug} value={d.slug}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by problem type"
              value={currentType ?? ""}
              onChange={(e) => onTypeChange(e.target.value)}
              className={SELECT_CLASS}
            >
              <option value="">All types</option>
              {types.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by language"
              value={language}
              onChange={(e) => setParam("lang", e.target.value || null)}
              className={SELECT_CLASS}
            >
              <option value="">All languages</option>
              {languages.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort"
              value={sort}
              onChange={(e) => setParam("sort", e.target.value)}
              className={SELECT_CLASS}
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>

            <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={(e) => setParam("hide_completed", e.target.checked ? "true" : null)}
                className="h-3 w-3 accent-foreground"
              />
              Hide completed
            </label>
          </div>
        </div>

        {allFiltered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-mono text-sm text-muted-foreground">
              No challenges match these filters.{" "}
              <button
                onClick={() => router.replace("?", { scroll: false })}
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                Clear all
              </button>
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-card/40">
                  {["Title", "Topic", "Sector", "Languages", "Difficulty"].map((col) => (
                    <th
                      key={col}
                      className="px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-wider text-muted-foreground"
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-foreground/15">
                {visible.map((challenge) => (
                  <ChallengeRow
                    key={challenge.id}
                    challenge={challenge}
                    href={cardHref(challenge.id)}
                    showCompleted={mode === "auth"}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}

        {hasMore && (
          <div className="mt-8 flex justify-center">
            <button
              onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
              className="border border-border font-mono text-xs text-muted-foreground px-6 py-2 hover:border-foreground/40 hover:text-foreground transition-colors"
            >
              Load more
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
