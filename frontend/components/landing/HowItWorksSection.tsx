const steps = [
  {
    number: "1",
    heading: "Pick a ticket",
    body: "Browse tickets from real open-source projects. Each one is a scoped problem — a bug, a broken feature, a missing edge case.",
  },
  {
    number: "2",
    heading: "Fix it in the browser",
    body: "Edit the relevant files in our workspace. No setup. No cloning. Sandpack runs your changes live as you type.",
  },
  {
    number: "3",
    heading: "Submit & grade",
    body: "Hit submit and the server runs scenario checks against your fix. You get per-check pass/fail results, not just a score.",
  },
];

export default function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-t border-border px-4 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-12 text-center text-2xl font-bold text-foreground sm:text-3xl">
          How it works
        </h2>
        <div className="grid gap-8 sm:grid-cols-3">
          {steps.map((step) => (
            <div key={step.number} className="flex flex-col gap-3">
              <span className="font-mono text-4xl font-bold text-muted-foreground/30">
                {step.number}
              </span>
              <h3 className="text-lg font-semibold text-foreground">
                {step.heading}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
