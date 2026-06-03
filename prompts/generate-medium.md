# Generate a MEDIUM challenge

You are authoring one **medium** backlogged challenge for a given domain. First read
`CHALLENGE_SPEC.md` in the project root — it is the binding ruleset. This file only
adds the medium-tier specifics.

## Inputs
- `domain` — the domain name to build for (e.g. "Fintech", "Logistics").
- `language` — optional, defaults to `python`.

## Medium-tier rules
- **Exactly 2 planted bugs**, both present in `broken_code` at once.
- The two bugs must be **independent** (fixing one does not require the other) and
  of **different kinds** — e.g. a logic/formula error *and* a missing edge-case
  guard, or a wrong condition *and* a data-handling mistake.
- **Minimum 5 test cases.** At least one test must isolate **each** bug (so the
  broken code fails for distinct reasons), plus the happy path and edge cases.
- Function can be slightly longer (≈10–25 lines) but still readable.
- `solution_code` fixes both bugs and nothing else, and passes all test cases.

## Domain grounding
Pick a believable real-world unit of work for `domain` (see CHALLENGE_SPEC.md §1).
Keep the scenario concrete and domain-specific in the description and persona message.

## Output
Return **only** the challenge as a single JSON object with every field from
CHALLENGE_SPEC.md §3 (including `domain`, excluding `status`). No prose, no code
fences — just the JSON object.

## Worked shape (Logistics example — adapt to the requested domain, do not copy)
```json
{
  "title": "calculate_shipping_cost mis-handles heavy and free-ship orders",
  "description": "The checkout shipping quote is wrong in two ways: orders over the free-shipping threshold still get charged, and the per-kg surcharge for heavy packages is applied to the whole weight instead of the amount over 10kg.",
  "expected_behavior": "Orders of $75+ ship free; otherwise base $5 plus $2 per kg above 10kg. calculate_shipping_cost(50, 12) returns 9.00.",
  "acceptance_criteria": ["Order total >= 75 ships free (0)", "Base cost is 5.00 under 10kg", "Heavy surcharge applies only to weight above 10kg"],
  "constraints": ["Keep the function signature unchanged", "Return a number"],
  "language": "python",
  "file_name": "shipping.py",
  "broken_code": "def calculate_shipping_cost(order_total, weight_kg):\n    if order_total > 75:\n        return 0\n    cost = 5\n    if weight_kg > 10:\n        cost += 2 * weight_kg\n    return cost\n",
  "entry_function": "calculate_shipping_cost",
  "difficulty": "medium",
  "persona_name": "Margaret Hamilton",
  "persona_level": "junior",
  "persona_channel": "#logistics",
  "persona_message": "our shipping quotes look off — a $75 order still gets charged, and a 12kg package quotes way more than I expected. calculate_shipping_cost(50, 12) gives me 29 but I thought it should be 9. help?",
  "test_cases": [
    {"name": "free shipping at threshold", "args": [75, 3], "expected": 0},
    {"name": "light order base cost", "args": [40, 5], "expected": 5},
    {"name": "heavy surcharge above 10kg", "args": [50, 12], "expected": 9.00},
    {"name": "just over free threshold", "args": [80, 20], "expected": 0},
    {"name": "exactly 10kg has no surcharge", "args": [30, 10], "expected": 5}
  ],
  "solution_code": "def calculate_shipping_cost(order_total, weight_kg):\n    if order_total >= 75:\n        return 0\n    cost = 5\n    if weight_kg > 10:\n        cost += 2 * (weight_kg - 10)\n    return cost\n",
  "domain": "Logistics"
}
```

Before returning, run the CHALLENGE_SPEC.md §7 checklist against your output, and
double-check that each of the two bugs is isolated by at least one test case.
