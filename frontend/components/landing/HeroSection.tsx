import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export default function HeroSection() {
  return (
    <section className="flex min-h-[calc(100svh-3.5rem)] flex-col items-center justify-center px-4 py-24 text-center sm:min-h-[70svh] sm:py-32">
      <h1 className="mb-4 max-w-2xl text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
        Practice fixing real engineering tickets.
      </h1>
      <p className="mb-10 max-w-lg text-lg text-muted-foreground sm:text-xl">
        Real codebases. Real bugs. Real PRs.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Link href="/tickets" className={cn(buttonVariants({ size: "lg" }))}>
          Browse tickets →
        </Link>
        <a
          href="#how-it-works"
          className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
        >
          How it works
        </a>
      </div>
    </section>
  );
}
