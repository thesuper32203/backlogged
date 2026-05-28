export default function LandingFooter() {
  return (
    <footer className="border-t border-border px-4 py-8">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
        <span className="font-mono font-semibold text-foreground">backlogged</span>
        <span>·</span>
        <span>© 2026</span>
        <span>·</span>
        <a href="/privacy" className="hover:text-foreground transition-colors">
          Privacy
        </a>
        <span>·</span>
        <a href="/terms" className="hover:text-foreground transition-colors">
          Terms
        </a>
        <span>·</span>
        <a
          href="mailto:thesuper2021@gmail.com"
          className="hover:text-foreground transition-colors"
        >
          Contact
        </a>
      </div>
    </footer>
  );
}
