"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

const SectorOrbit = dynamic(() => import("./SectorOrbit"), { ssr: false });

export default function HeroSection() {
  return (
    <section className="flex min-h-[calc(100svh-3.5rem)] items-center px-4 py-20 sm:px-6">
      <div className="mx-auto w-full max-w-6xl">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-[5fr_7fr]">

          {/* Left: headline + CTA */}
          <div>
            <h1
              className="mb-6 font-bold tracking-tight text-foreground leading-[0.95] [overflow-wrap:anywhere] min-w-0"
              style={{ fontSize: "clamp(2.5rem, 6.5vw, 5.5rem)" }}
            >
              Drop todo apps.
              <br />
              Learn{" "}
              <span className="text-orange">open source.</span>
            </h1>

            <p className="mb-8 max-w-md text-base leading-relaxed text-muted-foreground">
              Real codebases. Real bug-fix commits. Graded by the repo&apos;s
              real test suite — not vibes.
            </p>

            <div className="flex flex-wrap gap-3">
              <Link
                href="/onboarding"
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium h-11 px-8 bg-orange text-orange-foreground hover:opacity-90 transition-opacity"
              >
                Get started
              </Link>
              <a
                href="#how-it-works"
                className={cn(buttonVariants({ variant: "ghost", size: "lg" }))}
              >
                How it works ↓
              </a>
            </div>
          </div>

          {/* Right: sector orbit animation */}
          <div className="hidden lg:block" style={{ minHeight: 560 }}>
            <SectorOrbit />
          </div>

        </div>
      </div>
    </section>
  );
}
