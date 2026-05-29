"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import TicketCard from "@/components/shared/TicketCard";
import AppHeader from "@/components/dashboard/AppHeader";
import { filterAndSort, type Ticket } from "@/lib/mock-tickets";

const PAGE_SIZE = 4;

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "easiest", label: "Easiest first" },
  { value: "hardest", label: "Hardest first" },
] as const;

interface BrowsePageProps {
  mode: "auth" | "public";
  username?: string;
  tickets: Ticket[];
}

export default function BrowsePage({ mode, username, tickets }: BrowsePageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const hideCompleted = searchParams.get("hide_completed") === "true";
  const sort = searchParams.get("sort") ?? "newest";

  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value === null) {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      params.delete("cursor");
      router.replace(`?${params.toString()}`, { scroll: false });
      setVisibleCount(PAGE_SIZE);
    },
    [router, searchParams]
  );

  const allFiltered: Ticket[] = filterAndSort(tickets, { hideCompleted, sort });
  const visible = allFiltered.slice(0, visibleCount);
  const hasMore = visibleCount < allFiltered.length;

  function cardHref(slug: string) {
    return mode === "auth"
      ? `/app/tickets/${slug.toLowerCase()}`
      : `/tickets/${slug.toLowerCase()}`;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <AppHeader mode={mode} username={mode === "auth" ? username : undefined} />

      <main className="mx-auto w-full max-w-[960px] flex-1 px-6 py-10">
        <div className="mb-6 flex items-center justify-between border-b border-border pb-4">
          <h1 className="font-mono text-sm font-semibold text-foreground">Tickets</h1>

          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={hideCompleted}
                onChange={(e) =>
                  setParam("hide_completed", e.target.checked ? "true" : null)
                }
                className="h-3 w-3 accent-foreground"
              />
              Hide completed
            </label>

            <select
              value={sort}
              onChange={(e) => setParam("sort", e.target.value)}
              className="border border-border bg-background font-mono text-xs text-foreground px-2 py-1 focus:outline-none focus:ring-1 focus:ring-ring cursor-pointer"
            >
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {allFiltered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-mono text-sm text-muted-foreground">
              No tickets match these filters.{" "}
              <button
                onClick={() => router.replace("?", { scroll: false })}
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                Clear all
              </button>
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {visible.map((ticket) => (
              <TicketCard
                key={ticket.slug}
                slug={ticket.slug}
                difficulty={ticket.difficulty}
                type={ticket.type}
                surface={ticket.surface}
                title={ticket.title}
                excerpt={ticket.excerpt}
                files={ticket.files}
                completed={mode === "auth" ? ticket.completed : false}
                href={cardHref(ticket.slug)}
                owner={ticket.owner}
                repoName={ticket.repoName}
                repoStars={ticket.repoStars}
              />
            ))}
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
