import TicketCard from "@/components/shared/TicketCard";
import type { ChallengeSummary } from "@/lib/challenges";

const sampleTicket: ChallengeSummary = {
  id: "sample",
  difficulty: "easy",
  language: "python",
  title: "average() crashes on an empty list",
  excerpt:
    "average() throws a ZeroDivisionError when called with an empty list. It should return 0 instead of blowing up.",
  persona: {
    name: "Alex Chen",
    level: "junior",
    channel: "#help-needed",
    message: "hey can someone look at this? average() keeps crashing and I can't figure out why",
  },
  completed: false,
  createdAt: new Date(0).toISOString(),
  completedCount: 0,
  completionPct: 0,
  domains: [],
};

export default function SampleTicketSection() {
  return (
    <section className="border-t border-border px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-10 text-center text-2xl font-bold text-foreground sm:text-3xl">
          A ticket looks like this
        </h2>
        <div className="mx-auto max-w-2xl">
          <TicketCard challenge={sampleTicket} href="/signup" />
          <p className="mt-4 text-center text-xs text-muted-foreground">
            A real bug from a teammate who&apos;s stuck. Fix it, then coach them through it.
          </p>
        </div>
      </div>
    </section>
  );
}
