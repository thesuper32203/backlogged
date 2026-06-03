# Generate a HARD challenge

You are authoring one **hard** backlogged challenge for a given domain. First read
`CHALLENGE_SPEC.md` in the project root — it is the binding ruleset. This file only
adds the hard-tier specifics.

## Inputs
- `domain` — the domain name to build for (e.g. "Fintech", "Logistics").
- `language` — optional, defaults to `python`.

## Hard-tier rules
- **Exactly 3 planted bugs**, all present in `broken_code` at once.
- The three bugs must be **independent** and span different categories: one
  **logic/formula** error, one **edge-case** failure, and one **data-handling /
  formatting** mistake (e.g. wrong rounding, mutating shared state, wrong key,
  order, or type).
- **Minimum 6 test cases.** At least one test isolates **each** bug; include the
  happy path and several edge cases.
- The function may be a small unit of real logic (≈15–35 lines) — still a single
  self-contained function, stdlib only, fast (<3s).
- `solution_code` fixes all three bugs and nothing else, and passes every test case.

## Domain grounding
Pick a believable real-world unit of work for `domain` (see CHALLENGE_SPEC.md §1).
Hard challenges can model a slightly richer operation (building a summary object,
applying tiered rules, normalizing a record) but must stay within one function.

## Output
Return **only** the challenge as a single JSON object with every field from
CHALLENGE_SPEC.md §3 (including `domain`, excluding `status`). No prose, no code
fences — just the JSON object.

## Worked shape (Backend example — adapt to the requested domain, do not copy)
```json
{
  "title": "paginate_results returns wrong page math and an off spec",
  "description": "The API pagination helper is broken three ways: the page offset is off by one page, the total_pages count truncates instead of rounding up, and has_next is wrong on the last page. Clients are seeing duplicate and missing rows.",
  "expected_behavior": "paginate_results(items, page, per_page) returns the right slice plus correct total_pages (ceil) and has_next. Page 1 starts at index 0.",
  "acceptance_criteria": ["Page 1 returns the first per_page items", "total_pages rounds up for partial pages", "has_next is false on the last page"],
  "constraints": ["Keep the function signature unchanged", "Return a dict with keys: items, page, total_pages, has_next"],
  "language": "python",
  "file_name": "pagination.py",
  "broken_code": "def paginate_results(items, page, per_page):\n    start = page * per_page\n    end = start + per_page\n    total_pages = len(items) // per_page\n    return {\n        \"items\": items[start:end],\n        \"page\": page,\n        \"total_pages\": total_pages,\n        \"has_next\": page < total_pages,\n    }\n",
  "entry_function": "paginate_results",
  "difficulty": "hard",
  "persona_name": "Jeff Dean",
  "persona_level": "intern",
  "persona_channel": "#backend",
  "persona_message": "the results feed is showing dupes and skipping rows across pages, and the page count looks wrong for partial pages. paginate_results(list(range(10)), 1, 4) doesn't give me the first 4 items like I expected. can someone take a look?",
  "test_cases": [
    {"name": "first page slice", "args": [[0,1,2,3,4,5,6,7,8,9], 1, 4], "expected": {"items": [0,1,2,3], "page": 1, "total_pages": 3, "has_next": true}},
    {"name": "second page slice", "args": [[0,1,2,3,4,5,6,7,8,9], 2, 4], "expected": {"items": [4,5,6,7], "page": 2, "total_pages": 3, "has_next": true}},
    {"name": "last partial page", "args": [[0,1,2,3,4,5,6,7,8,9], 3, 4], "expected": {"items": [8,9], "page": 3, "total_pages": 3, "has_next": false}},
    {"name": "exact full last page", "args": [[0,1,2,3,4,5,6,7], 2, 4], "expected": {"items": [4,5,6,7], "page": 2, "total_pages": 2, "has_next": false}},
    {"name": "single page of few items", "args": [[1,2], 1, 4], "expected": {"items": [1,2], "page": 1, "total_pages": 1, "has_next": false}},
    {"name": "page past the end", "args": [[1,2,3], 2, 4], "expected": {"items": [], "page": 2, "total_pages": 1, "has_next": false}}
  ],
  "solution_code": "import math\n\ndef paginate_results(items, page, per_page):\n    start = (page - 1) * per_page\n    end = start + per_page\n    total_pages = math.ceil(len(items) / per_page) if items else 0\n    return {\n        \"items\": items[start:end],\n        \"page\": page,\n        \"total_pages\": total_pages,\n        \"has_next\": page < total_pages,\n    }\n",
  "domain": "Backend"
}
```

Note: the JSON `expected` objects above list keys in the same order the function
builds the dict. For JS/TS challenges this ordering is required (CHALLENGE_SPEC.md
§2.4); for Python it is not, but stay consistent anyway.

Before returning, run the CHALLENGE_SPEC.md §7 checklist against your output, and
verify each of the three bugs is isolated by at least one test case.
