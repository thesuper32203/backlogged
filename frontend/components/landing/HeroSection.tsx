import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export default function HeroSection() {
  return (
    <section className="flex min-h-[calc(100svh-3.5rem)] flex-col justify-center px-4 py-32 sm:px-6">
      <div className="mx-auto w-full max-w-3xl text-center">
        <h1
          className="mb-10 text-foreground [overflow-wrap:anywhere] min-w-0 tracking-tight"
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: 400,
            fontSize: "clamp(3.5rem, 9vw, 7.5rem)",
            lineHeight: "0.92",
          }}
        >
          Fix real bugs.{" "}
          <br className="hidden sm:block" />
          Become{" "}
          <em>formidable.</em>
        </h1>

        <p className="mx-auto mb-12 max-w-sm text-base leading-relaxed text-muted-foreground">
          Real codebases. Real bug-fix commits. Graded by the repo's real test suite — not vibes.
        </p>

        <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/challenges"
            className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium h-11 px-8 bg-orange text-orange-foreground hover:opacity-90 transition-opacity"
          >
            Browse challenges
          </Link>
          <a
            href="#how-it-works"
            className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}
          >
            How it works ↓
          </a>
        </div>
      </div>
    </section>
  );
}
