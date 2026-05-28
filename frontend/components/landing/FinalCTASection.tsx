import Link from "next/link";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export default function FinalCTASection() {
  return (
    <section className="border-t border-border px-4 py-20 text-center sm:py-24">
      <div className="mx-auto max-w-2xl">
        <h2 className="mb-8 text-2xl font-bold text-foreground sm:text-3xl">
          Ready to ship your first PR?
        </h2>
        <Link href="/tickets" className={cn(buttonVariants({ size: "lg" }))}>
          Browse tickets →
        </Link>
      </div>
    </section>
  );
}
