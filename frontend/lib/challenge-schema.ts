import type { TablesInsert } from "@/lib/supabase/database.types";
import { PERSONA_NAMES } from "@/lib/personas";

// Validates the LLM-authored challenge JSON pasted into the admin form. Returns a
// challenges insert payload plus the solution_code (stored separately), or a list of
// human-readable errors. No external deps — plain runtime checks.

const LANGUAGES = ["python", "javascript", "typescript"];
const LEVELS = ["intern", "junior", "mid", "senior"];
const DIFFICULTIES = ["easy", "medium", "hard"];

export interface ParsedChallenge {
  challenge: TablesInsert<"challenges">;
  solutionCode: string;
}

export interface ParseResult {
  ok: boolean;
  errors: string[];
  data?: ParsedChallenge;
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

export function parseChallengeJson(input: string): ParseResult {
  const errors: string[] = [];

  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(input);
  } catch (e) {
    return { ok: false, errors: [`Invalid JSON: ${e instanceof Error ? e.message : "parse error"}`] };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ok: false, errors: ["Top-level value must be a JSON object."] };
  }

  const str = (key: string): string => {
    const v = raw[key];
    if (typeof v !== "string" || v.trim() === "") {
      errors.push(`"${key}" is required and must be a non-empty string.`);
      return "";
    }
    return v;
  };

  const title = str("title");
  const description = str("description");
  const expected_behavior = str("expected_behavior");
  const language = str("language");
  const file_name = str("file_name");
  const broken_code = str("broken_code");
  const entry_function = str("entry_function");
  const persona_message = str("persona_message");

  if (language && !LANGUAGES.includes(language)) {
    errors.push(`"language" must be one of: ${LANGUAGES.join(", ")}.`);
  }

  const difficulty = typeof raw.difficulty === "string" ? raw.difficulty : "easy";
  if (!DIFFICULTIES.includes(difficulty)) {
    errors.push(`"difficulty" must be one of: ${DIFFICULTIES.join(", ")}.`);
  }

  const persona_level = typeof raw.persona_level === "string" ? raw.persona_level : "junior";
  if (!LEVELS.includes(persona_level)) {
    errors.push(`"persona_level" must be one of: ${LEVELS.join(", ")}.`);
  }

  const acceptance_criteria = raw.acceptance_criteria ?? [];
  if (!isStringArray(acceptance_criteria)) {
    errors.push(`"acceptance_criteria" must be an array of strings.`);
  }
  const constraints = raw.constraints ?? [];
  if (!isStringArray(constraints)) {
    errors.push(`"constraints" must be an array of strings.`);
  }

  const test_cases = raw.test_cases;
  if (!Array.isArray(test_cases) || test_cases.length === 0) {
    errors.push(`"test_cases" must be a non-empty array.`);
  } else {
    test_cases.forEach((tc, i) => {
      if (typeof tc !== "object" || tc === null) {
        errors.push(`test_cases[${i}] must be an object.`);
        return;
      }
      const t = tc as Record<string, unknown>;
      if (typeof t.name !== "string" || t.name.trim() === "")
        errors.push(`test_cases[${i}].name must be a non-empty string.`);
      if (!Array.isArray(t.args)) errors.push(`test_cases[${i}].args must be an array (the function arguments).`);
      if (!("expected" in t)) errors.push(`test_cases[${i}].expected is required.`);
    });
  }

  const solution_code = typeof raw.solution_code === "string" ? raw.solution_code : "";
  if (!solution_code.trim()) errors.push(`"solution_code" is required (the reference fix).`);

  const persona_name =
    typeof raw.persona_name === "string" && raw.persona_name.trim() ? raw.persona_name : PERSONA_NAMES[0];
  const persona_channel =
    typeof raw.persona_channel === "string" && raw.persona_channel.trim()
      ? raw.persona_channel
      : "#help-needed";

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    errors: [],
    data: {
      challenge: {
        title,
        description,
        expected_behavior,
        acceptance_criteria: acceptance_criteria as string[],
        constraints: constraints as string[],
        language,
        file_name,
        broken_code,
        entry_function,
        difficulty,
        persona_name,
        persona_level,
        persona_channel,
        persona_message,
        test_cases: test_cases as never,
        status: "draft",
      },
      solutionCode: solution_code,
    },
  };
}

export const EXAMPLE_CHALLENGE_JSON = JSON.stringify(
  {
    title: "average() crashes on an empty list",
    description:
      "The average() helper throws a ZeroDivisionError when called with an empty list. It should return 0 for an empty list instead of crashing.",
    expected_behavior: "average([]) returns 0; average([2, 4]) returns 3.0 as before.",
    acceptance_criteria: [
      "average([]) returns 0 instead of raising",
      "Non-empty lists are unchanged",
    ],
    constraints: ["Keep the function signature the same"],
    language: "python",
    file_name: "stats.py",
    broken_code:
      "def average(numbers):\n    total = 0\n    for n in numbers:\n        total += n\n    return total / len(numbers)\n",
    entry_function: "average",
    difficulty: "easy",
    persona_name: "Levy Rozman",
    persona_level: "junior",
    persona_channel: "#help-needed",
    persona_message:
      "hey can someone look at this? average() keeps crashing and I can't figure out why",
    test_cases: [
      { name: "empty list returns 0", args: [[]], expected: 0 },
      { name: "normal average", args: [[2, 4]], expected: 3.0 },
      { name: "single element", args: [[7]], expected: 7.0 },
    ],
    solution_code:
      "def average(numbers):\n    if not numbers:\n        return 0\n    total = 0\n    for n in numbers:\n        total += n\n    return total / len(numbers)\n",
  },
  null,
  2
);
