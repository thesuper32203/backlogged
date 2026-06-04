"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { signOut } from "@/app/actions/auth";
import FeedbackModal from "@/components/dashboard/FeedbackModal";

interface AppHeaderProps {
  mode: "auth" | "public";
  username?: string;
  image?: string;
}

function Avatar({ username, image }: { username: string; image?: string }) {
  const initial = username.charAt(0).toUpperCase();
  return (
    <div className="h-8 w-8 rounded-full overflow-hidden flex items-center justify-center bg-muted border border-border flex-shrink-0">
      {image ? (
        <img src={image} alt={username} className="h-full w-full object-cover" />
      ) : (
        <span className="font-mono text-xs font-semibold text-foreground">{initial}</span>
      )}
    </div>
  );
}

export default function AppHeader({ mode, username, image }: AppHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [menuOpen]);

  return (
    <>
    <header className="border-b border-border bg-nav">
      <div className="mx-auto flex max-w-[960px] items-center justify-between px-6 py-3">
        <Link
          href={mode === "auth" ? "/app/dashboard" : "/"}
          className="font-mono text-sm font-semibold tracking-tight text-orange"
        >
          backlogged
        </Link>

        {mode === "auth" && username ? (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center"
              aria-label="Open user menu"
            >
              <Avatar username={username} image={image} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-2 w-40 border border-border bg-background shadow-sm z-10">
                <div className="border-b border-border px-4 py-2">
                  <p className="font-mono text-xs text-muted-foreground truncate">{username}</p>
                </div>
                <Link
                  href="/app/settings"
                  onClick={() => setMenuOpen(false)}
                  className="block px-4 py-2 font-mono text-xs text-foreground hover:bg-muted transition-colors"
                >
                  Settings
                </Link>
                <button
                  onClick={() => { setMenuOpen(false); setFeedbackOpen(true); }}
                  className="block w-full px-4 py-2 text-left font-mono text-xs text-foreground hover:bg-muted transition-colors"
                >
                  Feedback
                </button>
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
    {feedbackOpen && <FeedbackModal onClose={() => setFeedbackOpen(false)} />}
    </>
  );
}
