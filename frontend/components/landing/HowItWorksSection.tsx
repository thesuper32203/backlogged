const steps = [
  {
    number: "1",
    heading: "Pick a challenge",
    body: "Browse real bug-fix commits mined from open-source projects. Each one is a scoped problem — a real bug a maintainer actually fixed.",
  },
  {
    number: "2",
    heading: "Fix it in the browser",
    body: "Edit the relevant files in our workspace. No setup. No cloning.",
  },
  {
    number: "3",
    heading: "Submit & grade",
    body: "Hit submit and the grader runs the repo's real test suite against your fix in Docker. You get per-test pass/fail — and the maintainer's reference diff once you pass.",
  },
];

export default function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      className="border-t border-border px-4 py-20 sm:px-6 sm:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <h2 className="mb-12 text-2xl font-black tracking-tight text-foreground sm:text-3xl">
          How it works
        </h2>
        <div className="grid gap-8 sm:grid-cols-3">
          {steps.map((step) => (
            <div key={step.number} className="flex flex-col gap-3">
              <span className="font-mono text-4xl font-black text-primary">
                {step.number}
              </span>
              <h3 className="text-base font-bold text-foreground">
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
