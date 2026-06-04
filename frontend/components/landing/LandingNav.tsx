"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

interface LandingNavProps {
  isAuthenticated?: boolean;
}

export default function LandingNav({ isAuthenticated = false }: LandingNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-nav">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="font-mono text-base font-semibold tracking-tight text-orange"
        >
          backlogged
        </Link>

        {/* Desktop nav */}
        <div className="hidden sm:flex items-center gap-2">
          <Link
            href="/onboarding"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            Browse challenges
          </Link>
          {isAuthenticated ? (
            <Link
              href="/app/challenges"
              className={cn(buttonVariants({ size: "sm" }))}
            >
              Open dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Sign in
            </Link>
          )}
        </div>

        {/* Mobile hamburger */}
        <button
          className="sm:hidden p-1 text-muted-foreground"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="sm:hidden border-t border-border bg-nav px-4 py-3 flex flex-col gap-2">
          <Link
            href="/onboarding"
            className="py-2 text-sm text-foreground"
            onClick={() => setMobileOpen(false)}
          >
            Browse challenges
          </Link>
          {isAuthenticated ? (
            <Link
              href="/app/challenges"
              className="py-2 text-sm text-foreground"
              onClick={() => setMobileOpen(false)}
            >
              Open dashboard
            </Link>
          ) : (
            <Link
              href="/login"
              className="py-2 text-sm text-foreground"
              onClick={() => setMobileOpen(false)}
            >
              Sign in
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
