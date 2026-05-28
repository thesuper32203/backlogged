export default function LandingFooter() {
  return (
    <footer
      style={{
        background: "oklch(0.04 0 0)",
        color: "oklch(0.96 0.012 88)",
      }}
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col gap-12 sm:flex-row sm:gap-20">
          {/* Brand */}
          <div className="flex-1">
            <span
              className="font-mono text-lg font-bold tracking-tight"
              style={{ color: "var(--color-accent)" }}
            >
              backlogged
            </span>
            <p
              className="mt-3 max-w-xs text-sm leading-relaxed"
              style={{ color: "oklch(0.48 0 0)" }}
            >
              The practice layer between bootcamp and your first real PR.
            </p>
          </div>

          {/* Link columns */}
          <div className="flex flex-wrap gap-12">
            <div className="flex flex-col gap-3">
              <span
                className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: "oklch(0.40 0 0)" }}
              >
                Product
              </span>
              <a
                href="/tickets"
                className="text-sm transition-opacity hover:opacity-60"
              >
                Browse tickets
              </a>
              <a
                href="#how-it-works"
                className="text-sm transition-opacity hover:opacity-60"
              >
                How it works
              </a>
            </div>

            <div className="flex flex-col gap-3">
              <span
                className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: "oklch(0.40 0 0)" }}
              >
                Account
              </span>
              <a
                href="/login"
                className="text-sm transition-opacity hover:opacity-60"
              >
                Log in
              </a>
              <a
                href="/signup"
                className="text-sm transition-opacity hover:opacity-60"
              >
                Sign up
              </a>
            </div>

            <div className="flex flex-col gap-3">
              <span
                className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: "oklch(0.40 0 0)" }}
              >
                Legal
              </span>
              <a
                href="/privacy"
                className="text-sm transition-opacity hover:opacity-60"
              >
                Privacy
              </a>
              <a
                href="/terms"
                className="text-sm transition-opacity hover:opacity-60"
              >
                Terms
              </a>
            </div>
          </div>
        </div>

        {/* Bottom row */}
        <div
          className="mt-12 flex flex-wrap items-center justify-between gap-4 pt-8 text-xs"
          style={{
            borderTop: "1px solid oklch(0.18 0 0)",
            color: "oklch(0.38 0 0)",
          }}
        >
          <span>© 2026 backlogged</span>
          <a
            href="mailto:thesuper2021@gmail.com"
            className="transition-opacity hover:opacity-60"
          >
            Contact
          </a>
        </div>
      </div>
    </footer>
  );
}
