import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export default function FinalCTASection() {
  return (
    <section className="border-t border-border px-4 py-20 text-center sm:px-6 sm:py-24">
      <div className="mx-auto max-w-2xl">
        <h2
          className="mb-8 font-black tracking-tight text-foreground [overflow-wrap:anywhere] min-w-0 sm:text-4xl lg:text-5xl"
          style={{ fontSize: "clamp(2rem, 5vw, 3.5rem)" }}
        >
          Ready to ship your first PR?
        </h2>
        <Link
          href="/challenges"
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium h-11 px-8 bg-orange text-orange-foreground hover:opacity-90 transition-opacity"
        >
          Browse challenges →
        </Link>
      </div>
    </section>
  );
}
