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
    <header className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
      <nav className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="font-mono text-base font-semibold text-foreground tracking-tight"
        >
          backlogged
        </Link>

        {/* Desktop nav */}
        <div className="hidden sm:flex items-center gap-2">
          <Link
            href="/tickets"
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
          >
            Browse tickets
          </Link>
          {isAuthenticated ? (
            <Link
              href="/app/tickets"
              className={cn(buttonVariants({ size: "sm" }))}
            >
              Open dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                Sign up
              </Link>
            </>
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
        <div className="sm:hidden border-t border-border bg-background px-4 py-3 flex flex-col gap-2">
          <Link
            href="/tickets"
            className="py-2 text-sm text-foreground"
            onClick={() => setMobileOpen(false)}
          >
            Browse tickets
          </Link>
          {isAuthenticated ? (
            <Link
              href="/app/tickets"
              className="py-2 text-sm text-foreground"
              onClick={() => setMobileOpen(false)}
            >
              Open dashboard
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="py-2 text-sm text-foreground"
                onClick={() => setMobileOpen(false)}
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="py-2 text-sm text-foreground"
                onClick={() => setMobileOpen(false)}
              >
                Sign up
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
