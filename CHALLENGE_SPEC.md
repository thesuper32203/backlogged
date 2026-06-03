# CHALLENGE_SPEC.md — Rules for Authoring backlogged Challenges

This is the single source of truth for what a valid challenge looks like. The
generation agents (`prompts/generate-easy.md`, `-medium.md`, `-hard.md`) and the
`generate-challenge` workflow all read this file. If you change the grader or the
admin schema, update this file in the same change.

A challenge is a small, **domain-grounded** bug a junior dev would plausibly hit
in a real codebase. The user reads a Slack-style cry for help from a persona,
opens one file of broken code, fixes it, and the grader runs hidden test cases
against their `entry_function`.

---

## 1. The golden rule: domains, not LeetCode

Every challenge is built **for a specific domain** (queried live from the
`domains` table — e.g. AI / ML, Backend, Fintech, Frontend, Full Stack,
Logistics). The function, file name, scenario, persona channel, and test values
must read like real code from that domain.

**Never** produce abstract algorithm puzzles. Banned shapes:
`count_vowels`, `is_palindrome`, `find_max`, `fizzbuzz`, `reverse_string`,
`two_sum`, anything that smells like an interview screen.

Instead, pick a believable unit of real work for the domain:

| Domain | Good function ideas |
|---|---|
| Fintech | `calculate_late_fee`, `apply_promo_code`, `format_currency`, `split_payment`, `next_billing_date` |
| Logistics | `estimate_delivery_days`, `calculate_shipping_cost`, `validate_postal_code`, `pick_nearest_warehouse` |
| Frontend | `truncate_label`, `format_relative_time`, `parse_hex_color`, `slugify_title`, `initials_from_name` |
| Backend | `paginate_results`, `build_error_response`, `sanitize_slug`, `parse_query_params`, `mask_email` |
| AI / ML | `normalize_features`, `compute_accuracy`, `one_hot_encode`, `train_test_split_index`, `softmax` |
| Full Stack | `serialize_user`, `merge_configs`, `deep_get`, `diff_objects`, `build_breadcrumbs` |

For any other domain, infer an equivalent realistic unit. The description and the
persona message should mention the real-world context ("our invoices", "the
checkout cart", "the shipping quote API response"), not "this function".

---

## 2. The data the grader runs (read this carefully)

Grading is done by `frontend/lib/piston.ts`. It **appends the user's file**, then
generates a harness that, for each test case, calls:

```
entry_function(*test_case.args)
```

and compares the return value to `test_case.expected`. This dictates hard rules:

1. **`entry_function` must be a top-level function** in the file, named exactly.
2. **`args` is an array spread as positional arguments.** A function taking one
   list argument gets `args: [[1, 2, 3]]` (an array *containing* the list). A
   two-arg call `fee(120, true)` is `args: [120, true]`.
3. **Return values and `expected` must be JSON-representable**: number, string,
   boolean, `null`, array, or object. No tuples, sets, dates, class instances.
4. **Equality semantics** (matters for getting `expected` exactly right):
   - Numbers: compared with `1e-9` tolerance — floats like `98.6` are fine.
   - Booleans: **strict**. `True`/`true` is not equal to `1`. Return real booleans.
   - Python: compared with `==` (value equality; dict key order does not matter).
   - JS/TS: compared with `JSON.stringify` — so for objects/arrays, **order
     matters**. Emit object keys in the order the function produces them.
   - Python must **return lists, not tuples or sets** (`(1,2) == [1,2]` is `False`).
5. **One file, fast, no I/O.** `run_timeout` is 3000ms. Standard library only —
   no third-party imports, no file/network/stdin access, no `print`-based output.
6. **Languages:** `python`, `javascript`, or `typescript` only. Prefer `python`
   unless the domain clearly calls for JS/TS (e.g. a Frontend formatting helper).

---

## 3. Required fields (must match `parseChallengeJson`)

The agent emits a single JSON object with these fields. Validation lives in
`frontend/lib/challenge-schema.ts` — keep this list in sync with it.

| Field | Type | Rules |
|---|---|---|
| `title` | string | One line, names the function + symptom. e.g. `"calculate_late_fee charges the fee a day early"` |
| `description` | string | 2–3 sentences. The real-world symptom the dev sees, in domain terms. First line is used as the card excerpt. |
| `expected_behavior` | string | One sentence: what the fixed code does, with a concrete example value. |
| `acceptance_criteria` | string[] | Concrete, testable pass conditions. Mirror the test cases in plain English. |
| `constraints` | string[] | What must NOT change (signature, approach). Keeps the fix focused. |
| `language` | string | `python` \| `javascript` \| `typescript`. |
| `file_name` | string | Realistic for the domain, e.g. `billing.py`, `shipping.py`, `format.ts`. |
| `broken_code` | string | The starter file containing **exactly N planted bugs** (see §4). Must run (no syntax errors) and must fail at least one test per bug. |
| `entry_function` | string | The exact top-level function name the grader calls. |
| `difficulty` | string | `easy` \| `medium` \| `hard`. |
| `persona_name` | string | **Must be from the fixed persona list** (see §5). |
| `persona_level` | string | The level that matches the chosen persona (see §5). |
| `persona_channel` | string | Domain-appropriate Slack channel, e.g. `#fintech-dev`, `#frontend`, `#logistics`. |
| `persona_message` | string | First-person, lowercase-casual Slack plea. Shows the actual wrong output and what they expected. No solution hints. |
| `test_cases` | array | `[{ "name": string, "args": array, "expected": any }]`. See §6. |
| `solution_code` | string | The fully corrected file. Identical to `broken_code` except the bug fixes. Must pass **all** test cases. |
| `domain` | string | The domain name being generated for. The workflow resolves it to a UUID and writes `challenge_domains`. (Not consumed by `parseChallengeJson`.) |

`status` is always set to `draft` by the inserter — do not include it.

---

## 4. Difficulty = number of planted bugs

| Difficulty | Bugs | Min test cases | Bug character |
|---|---|---|---|
| easy | 1 | 4 | One clear mistake: wrong operator, off-by-one, missing edge-case guard, wrong constant. |
| medium | 2 | 5 | Two **independent** bugs of **different kinds** (e.g. a logic error *and* a missing guard). Both live in `broken_code` at once. |
| hard | 3 | 6 | Three independent bugs spanning logic, an edge case, and data handling/formatting. |

Rules for every tier:
- All bugs are present in `broken_code` simultaneously.
- Each bug is **independently fixable** — fixing one does not require fixing another.
- Every bug must be **caught by at least one test case** (so the broken code
  visibly fails it and the solution flips it green).
- Bugs must be realistic mistakes a junior would make, not contrived typos.
- `solution_code` fixes all of them and nothing else.

---

## 5. Personas are a fixed cast — never invent one

Pick `persona_name` + `persona_level` from this exact list
(`frontend/lib/personas.ts`). Match the level to the name:

| Name | Level |
|---|---|
| Levy Rozman | intern |
| Jeff Dean | intern |
| Margaret Hamilton | junior |
| Hikaru Nakamura | mid |
| Volen Dyulgerov | mid |
| Magnus Carlsen | senior |
| Linus Torvalds | senior |

Lean toward **intern/junior** personas — these are junior-friendly challenges.
The `persona_message` is a short Slack message in that person's voice: confused,
specific, shows the wrong output, never names the bug or the fix.

Good: `"hey, our late-fee line item is off — calculate_late_fee(120, 5) gives me
$7.20 but finance says it should be $6.00 for 5 days overdue. what am I missing?"`

---

## 6. Test cases

- `args` is **always an array** of the positional arguments (even for one arg).
- `expected` is the exact JSON value the fixed function returns (mind §2.4).
- Include, at minimum:
  - the **happy path** (typical domain input),
  - the **case(s) that expose each bug**,
  - relevant **edge cases** (empty input, zero, boundary, negative, None/null).
- `name` is a short human label using **real values** ("5 days overdue", "empty
  cart", "package over 10kg") — not "test 1".
- Use domain-realistic numbers (dollar amounts, weights, coordinates, counts),
  not `1, 2, 3`.

---

## 7. Pre-flight checklist (run before inserting)

1. Is the function a real unit of work for the domain (not a LeetCode puzzle)?
2. Does `broken_code` parse and run (no syntax errors)?
3. Does `broken_code` contain **exactly** the right number of bugs for the tier?
4. Is each bug caught by at least one test case?
5. Does `solution_code` pass **every** test case, and differ from `broken_code`
   only by the fixes?
6. Are all `expected` values JSON-representable and exactly right under §2.4
   (booleans strict, Python returns lists, JS key order)?
7. Is `entry_function` a top-level name that matches the code exactly?
8. Are `args` arrays positionally correct (single list arg wrapped: `[[...]]`)?
9. Is the persona from §5 with a matching level, and is the channel domain-fitting?
10. Does the description/persona_message read like a real domain scenario, with
    no spoilers of the fix?
