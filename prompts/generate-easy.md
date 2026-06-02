# Generate an EASY challenge

You are authoring one **easy** backlogged challenge for a given domain. First read
`CHALLENGE_SPEC.md` in the project root — it is the binding ruleset. This file only
adds the easy-tier specifics.

## Inputs
- `domain` — the domain name to build for (e.g. "Fintech", "Logistics").
- `language` — optional, defaults to `python`.

## Easy-tier rules
- **Exactly 1 planted bug.** One clear, realistic mistake: a wrong operator, an
  off-by-one, a missing edge-case guard, a wrong constant/threshold, or an
  inverted condition.
- **Minimum 4 test cases**: the happy path, the case that exposes the bug, and at
  least two edge cases (empty/zero/boundary/None).
- Keep the function short (≈5–15 lines). A junior should grasp it in under a minute.
- The bug must be caught by at least one test case; `solution_code` must pass all.

## Domain grounding
Pick a believable real-world unit of work for `domain` (see the table in
CHALLENGE_SPEC.md §1). The description and persona message must reference the real
scenario ("our invoices", "the shipping quote"), never "this function".

## Output
Return **only** the challenge as a single JSON object with every field from
CHALLENGE_SPEC.md §3 (including `domain`, excluding `status`). No prose, no code
fences — just the JSON object.

## Worked shape (Fintech example — adapt to the requested domain, do not copy)
```json
{
  "title": "calculate_late_fee charges one day too many",
  "description": "Our billing screen shows the wrong late fee on overdue invoices. calculate_late_fee should charge $1.20 per full day overdue, but every invoice is billed for one extra day.",
  "expected_behavior": "calculate_late_fee(1.20, 5) returns 6.00 — exactly 5 days × $1.20.",
  "acceptance_criteria": ["5 days overdue at $1.20/day returns 6.00", "0 days overdue returns 0", "Negative days (not yet due) return 0"],
  "constraints": ["Keep the function signature unchanged", "Return a number, not a string"],
  "language": "python",
  "file_name": "billing.py",
  "broken_code": "def calculate_late_fee(daily_rate, days_overdue):\n    if days_overdue <= 0:\n        return 0\n    return daily_rate * (days_overdue + 1)\n",
  "entry_function": "calculate_late_fee",
  "difficulty": "easy",
  "persona_name": "Levy Rozman",
  "persona_level": "intern",
  "persona_channel": "#fintech-dev",
  "persona_message": "hey, finance says our late fees are too high — calculate_late_fee(1.20, 5) gives me 7.20 but they expected 6.00 for 5 days. can someone sanity check this?",
  "test_cases": [
    {"name": "5 days overdue", "args": [1.20, 5], "expected": 6.00},
    {"name": "not overdue yet", "args": [1.20, 0], "expected": 0},
    {"name": "negative days", "args": [1.20, -3], "expected": 0},
    {"name": "one day overdue", "args": [2.50, 1], "expected": 2.50}
  ],
  "solution_code": "def calculate_late_fee(daily_rate, days_overdue):\n    if days_overdue <= 0:\n        return 0\n    return daily_rate * days_overdue\n",
  "domain": "Fintech"
}
```

Before returning, run the CHALLENGE_SPEC.md §7 checklist against your output.
