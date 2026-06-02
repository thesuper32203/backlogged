import "server-only";
import type { ChallengeDetail, TestResult } from "@/lib/challenges";
import { LEVEL_LABEL } from "@/lib/challenges";

// Coaching feedback: the LLM acts as a guide that helps the *user* (the mentor) figure
// out how to steer the stuck developer. It never plays the developer and never pastes a
// full solution — it nudges toward the fix and how to explain it.

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001";

const SYSTEM_PROMPT = `You are a coaching assistant inside "backlogged", a practice platform for developers.

The user is acting as a MENTOR. A simulated developer (with a seniority level: intern, junior, mid, or senior) is stuck on a bug and asked for help. The user edited the developer's code to fix it. Automated tests then ran.

Your job: coach the mentor. In 2-4 short sentences:
- Say whether their fix looks right, based on the test results.
- If tests fail, give a targeted HINT about what's still wrong — never paste a full corrected solution.
- Suggest how the mentor could explain the fix/concept to the developer, matching the developer's seniority (more foundational for an intern, more concise for a senior).

Tone: warm, direct, like a staff engineer doing a quick review. No headings, no bullet lists, no code blocks unless a one-token reference is unavoidable. Plain prose.`;

function summarizeResults(results: TestResult[]): string {
  if (results.length === 0) return "No tests produced output (the code likely failed to run).";
  return results
    .map((r) => {
      if (r.passed) return `PASS ${r.name}`;
      if (r.error) return `FAIL ${r.name} — error: ${r.error}`;
      return `FAIL ${r.name} — got ${r.got ?? "?"}`;
    })
    .join("\n");
}

export async function coachFeedback(opts: {
  challenge: ChallengeDetail;
  userCode: string;
  results: TestResult[];
  allPassed: boolean;
  runError?: string;
}): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    // Degrade gracefully: the grade still works, just without narrative coaching.
    return opts.allPassed
      ? "All tests pass — the fix holds. (AI coaching is unavailable: ANTHROPIC_API_KEY is not set.)"
      : "Some tests are still failing — check the cases below. (AI coaching is unavailable: ANTHROPIC_API_KEY is not set.)";
  }

  const { challenge } = opts;
  const userPrompt = `Developer: ${challenge.persona.name} (${LEVEL_LABEL[challenge.persona.level]})
Their ask: "${challenge.persona.message}"

Bug: ${challenge.title}
${challenge.description}

Expected behavior: ${challenge.expectedBehavior}

The mentor's submitted code (${challenge.fileName}):
\`\`\`
${opts.userCode}
\`\`\`

Test results (${opts.allPassed ? "ALL PASSED" : "some failing"}):
${opts.runError ? `Run error: ${opts.runError}\n` : ""}${summarizeResults(opts.results)}

Coach the mentor now.`;

  try {
    const res = await fetch(ANTHROPIC_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 400,
        system: [
          {
            type: "text",
            text: SYSTEM_PROMPT,
            cache_control: { type: "ephemeral" },
          },
        ],
        messages: [{ role: "user", content: userPrompt }],
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      console.error("anthropic error", res.status, text.slice(0, 500));
      return "Couldn't reach the coaching model just now. The test results above still stand.";
    }

    const body = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = (body.content ?? [])
      .filter((b) => b.type === "text")
      .map((b) => b.text ?? "")
      .join("")
      .trim();
    return text || "Couldn't generate coaching feedback this time.";
  } catch (e) {
    console.error("anthropic fetch failed", e);
    return "Couldn't reach the coaching model just now. The test results above still stand.";
  }
}
