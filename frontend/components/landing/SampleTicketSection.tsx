import TicketCard from "@/components/shared/TicketCard";

const sampleTicket = {
  slug: "TICK-107",
  difficulty: "medium" as const,
  type: "bug",
  surface: "frontend",
  title: "Fix the broken Submit button on the settings page",
  excerpt:
    "When users click Submit on /settings, the form data is lost and the page reloads to its initial state. The onClick handler fires but the POST request never reaches the server.",
  files: [
    { name: "SettingsPage.jsx", locked: false },
    { name: "Settings.css", locked: false },
    { name: "Button.jsx", locked: true },
  ],
};

export default function SampleTicketSection() {
  return (
    <section className="border-t border-border px-4 py-20 sm:py-24">
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-10 text-center text-2xl font-bold text-foreground sm:text-3xl">
          A ticket looks like this
        </h2>
        <div className="mx-auto max-w-2xl">
          <TicketCard {...sampleTicket} />
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Lock icon means read-only. You edit the unlocked files.
          </p>
        </div>
      </div>
    </section>
  );
}
