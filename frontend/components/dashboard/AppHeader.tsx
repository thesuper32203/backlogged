"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { signOut } from "@/app/actions/auth";

interface AppHeaderProps {
  mode: "auth" | "public";
  username?: string;
}

export default function AppHeader({ mode, username }: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex max-w-[960px] items-center justify-between px-6 py-4">
        <Link
          href={mode === "auth" ? "/app/challenges" : "/"}
          className="font-mono text-sm font-semibold tracking-tight text-orange"
        >
          backlogged
        </Link>

        {mode === "auth" && username ? (
          <div className="relative">
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              {username}
              <ChevronDown size={12} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-1 w-32 border border-border bg-background shadow-sm z-10">
                <form action={signOut}>
                  <button
                    type="submit"
                    className="block w-full px-4 py-2 text-left font-mono text-xs text-foreground hover:bg-muted transition-colors"
                  >
                    Sign out
                  </button>
                </form>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="font-mono text-xs bg-orange text-orange-foreground px-3 py-1.5 hover:opacity-90 transition-opacity"
            >
              Sign up
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
