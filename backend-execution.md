# backlogged — Backend Execution

> **v2 — not built yet.** This doc describes infrastructure that is deferred past MVP. See [mvp-scope.md](mvp-scope.md) — v1 ships frontend tickets only. The design here is captured so it's ready when backend and full-stack tickets enter the build queue, and so the schema and pipeline output don't drift from what's planned. Nothing in this doc should be implemented until MVP is shipped.

## Overview

This doc covers two ticket types:

- **Backend tickets** — the user edits server-side code. Submissions run in Judge0, an isolated container engine. Tests are either stdin/stdout pairs or HTTP requests against the user's running server.
- **Full-stack tickets** — backend + frontend in sequence. Backend phase must pass before frontend phase starts. Frontend phase uses a mock API (not the user's real backend) whose response body matches what the backend test cases expect.

The file-delivery and editor layer is shared with all ticket types and lives in [file-routing.md](file-routing.md). Frontend execution lives in [frontend-execution.md](frontend-execution.md). The high-level architecture lives in [arch-overview.md](arch-overview.md).

---

## Why Judge0

Judge0 is an open-source code execution API built for this use case. Each submission runs in an isolated container with configurable time and memory limits. It supports 60+ languages including Python, Java, JavaScript (Node), Go, C/C++, and more.

The alternative would be running user code directly on the API server with a homegrown sandbox. That path is a security disaster waiting to happen. Judge0 has already solved the isolation problem.

---

## Self-Hosting Judge0

```bash
git clone https://github.com/judge0/judge0
cd judge0
docker-compose up -d
```

Judge0 will be available at `http://localhost:2358`. In production, it runs on a Fly.io VM in a private network — users never hit it directly. See the hosting row in the tech stack table in [arch-overview.md](arch-overview.md).

Judge0 is a 4-container app (server, worker, its own Postgres, Redis). 256MB of RAM is not enough — plan for a `shared-cpu-1x@1024MB` or `2048MB` Fly VM (~$5–10/mo) once this is deployed.

---

## Submitting Code

```javascript
const JUDGE0_URL = process.env.JUDGE0_URL; // your self-hosted instance

const LANGUAGE_IDS = {
  python:     71,
  java:       62,
  javascript: 93,  // Node.js 18
  cpp:        54,
  go:         95,
};

async function executeCode({ language, code, stdin, expectedOutput }) {
  const submission = await fetch(`${JUDGE0_URL}/submissions?wait=true`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      language_id:     LANGUAGE_IDS[language],
      source_code:     Buffer.from(code).toString('base64'),
      stdin:           Buffer.from(stdin).toString('base64'),
      expected_output: Buffer.from(expectedOutput).toString('base64'),
      cpu_time_limit:  5,      // seconds
      memory_limit:    128000, // KB
    }),
  }).then(r => r.json());

  return {
    status:         submission.status.description,
    passed:         submission.status.id === 3,  // 3 = Accepted
    stdout:         atob(submission.stdout ?? ''),
    stderr:         atob(submission.stderr ?? ''),
    compileOutput:  atob(submission.compile_output ?? ''),
    time:           submission.time,
    memory:         submission.memory,
  };
}
```

---

## Test Case Format

Backend test cases are stored per ticket in the `test_cases` table (schema in [file-routing.md](file-routing.md)).

Every row is `{ kind, payload, hidden, sort_order }`. The grader dispatches by `kind`. The CHECK constraint in the schema (see [file-routing.md](file-routing.md)) rejects malformed payloads at write time so the grader never sees a bad row.

### `kind = 'stdio'` — stdin/stdout tickets

```json
{
  "testCases": [
    { "id": 1, "kind": "stdio", "hidden": false, "sort_order": 0,
      "payload": { "input": "5",    "expected": "10"   } },
    { "id": 2, "kind": "stdio", "hidden": false, "sort_order": 1,
      "payload": { "input": "0",    "expected": "0"    } },
    { "id": 3, "kind": "stdio", "hidden": false, "sort_order": 2,
      "payload": { "input": "-3",   "expected": "-6"   } },
    { "id": 4, "kind": "stdio", "hidden": true,  "sort_order": 3,
      "payload": { "input": "1000", "expected": "2000" } }
  ]
}
```

### `kind = 'http'` — API endpoint tickets

For tickets where the user is building a route:

```json
{
  "testCases": [
    {
      "id": 1,
      "kind": "http",
      "hidden": false,
      "sort_order": 0,
      "payload": {
        "request": {
          "method":  "GET",
          "path":    "/api/dashboard",
          "headers": {},
          "body":    null
        },
        "expected_status": 200,
        "expected_body": {
          "revenue": 42000,
          "users":   318
        }
      }
    }
  ]
}
```

For HTTP tests the grader starts the user's server in a Judge0 container, sends `payload.request` using a test harness script, and compares the response status to `payload.expected_status` and body to `payload.expected_body`.

Adding a new kind later (e.g. `grpc`, `cli`) costs one CHECK branch + one grader dispatch arm — no schema migration.

---

## Running All Test Cases

```javascript
async function runBackendTicket(ticket, code) {
  const results = await Promise.all(
    ticket.testCases.map(async tc => {
      let result;
      if (tc.kind === 'stdio') {
        result = await executeCode({
          language:       ticket.language,
          code,
          stdin:          tc.payload.input,
          expectedOutput: tc.payload.expected,
        });
      } else if (tc.kind === 'http') {
        result = await executeHttpTest({
          language:       ticket.language,
          code,
          request:        tc.payload.request,
          expectedStatus: tc.payload.expected_status,
          expectedBody:   tc.payload.expected_body,
        });
      } else {
        throw new Error(`unknown test_case kind: ${tc.kind}`);
      }
      return { ...tc, result };
    })
  );

  const passed = results.filter(r => r.result.passed).length;
  return { results, passed, total: results.length };
}
```

`executeHttpTest` boots the user's server in a Judge0 container, fires `payload.request`, and compares status + body to the expected values. The dispatch table grows by one arm per new `kind`.

---

## Hidden Test Cases

Hidden test cases run on every submission but their expected output is never sent to the client. Store them server-side only. When returning results to the client:

```javascript
function sanitizeForClient(testCase) {
  if (testCase.hidden) {
    return {
      ...testCase,
      expected: null,  // never send this to the client
    };
  }
  return testCase;
}
```

The client shows the user whether they passed or failed, but not what the expected output was.

---

## Full-Stack Tickets

### Execution Order

Full-stack tickets have two phases that run sequentially. The frontend phase only starts if the backend phase passes completely. This ensures the user has correctly implemented the API contract before testing the display logic.

```
Phase 1: Backend (Judge0)
  ├── All test cases run
  ├── If any fail → stop, show backend results, frontend locked
  └── If all pass → unlock Phase 2

Phase 2: Frontend (Sandpack + Scenarios)
  ├── Scenarios run with mocked API
  │   (mock response matches what backend was supposed to return)
  └── DOM checks validate correct display
```

The frontend phase uses the same scenario machinery documented in [frontend-execution.md](frontend-execution.md).

### Ticket Config

```json
{
  "ticketId": "TICK-201",
  "type": "fullstack",
  "title": "Build the dashboard API and wire it to the frontend",
  "files": [
    { "path": "api/routes/dashboard.py",             "editable": true  },
    { "path": "api/models/metrics.py",               "editable": false },
    { "path": "frontend/src/pages/Dashboard.jsx",    "editable": true  },
    { "path": "frontend/src/pages/Dashboard.css",    "editable": true  },
    { "path": "frontend/src/components/StatCard.jsx","editable": false }
  ],
  "sandpackTemplate": "react",
  "backend": {
    "language": "python",
    "testCases": [
      {
        "id": 1,
        "kind": "http",
        "hidden": false,
        "sort_order": 0,
        "payload": {
          "request": { "method": "GET", "path": "/api/dashboard" },
          "expected_status": 200,
          "expected_body": { "revenue": 42000, "users": 318, "growth": 12.4 }
        }
      },
      {
        "id": 2,
        "kind": "http",
        "hidden": true,
        "sort_order": 1,
        "payload": {
          "request": {
            "method":  "GET",
            "path":    "/api/dashboard",
            "headers": { "X-Force-Error": "true" }
          },
          "expected_status": 500
        }
      }
    ]
  },
  "frontend": {
    "scenarios": [
      {
        "name": "Dashboard renders all metrics",
        "mockApi": {
          "status": 200,
          "body": { "revenue": 42000, "users": 318, "growth": 12.4 }
        },
        "action": { "type": "load" },
        "checks": [
          { "selector": "#revenue",    "type": "contains", "text": "42000", "label": "#revenue shows 42000"   },
          { "selector": "#user-count", "type": "contains", "text": "318",   "label": "#user-count shows 318"  },
          { "selector": "#growth",     "type": "contains", "text": "12.4",  "label": "#growth shows 12.4"     },
          { "selector": "#error",      "type": "hidden",                    "label": "#error hidden on success"}
        ]
      },
      {
        "name": "API failure shows error state",
        "mockApi": {
          "status": 500,
          "body": {}
        },
        "action": { "type": "load" },
        "checks": [
          { "selector": "#error",   "type": "visible",        "label": "#error visible on 500"     },
          { "selector": "#revenue", "type": "empty-or-hidden", "label": "#revenue cleared on error" }
        ]
      }
    ]
  }
}
```

Note that the `mockApi.body` in the frontend scenario matches the `expected_body` of the corresponding backend test case. The pipeline is responsible for keeping that contract aligned when it generates a full-stack ticket — if they drift, the user can pass backend tests but the frontend scenario will fail against a body the backend never produced. See Risk 8 in `blueprint-contradictions.md` for the ingestion-time assertion that enforces this.

### Grading Full-Stack Tickets

A full-stack submission reads from **two independent tables** (`test_cases` and `scenarios`) and runs them in sequence. There is no joined "full-stack test row" — the `tickets.surface` column tells the orchestrator to load both.

```
POST /api/tickets/:slug/submit            ── surface = 'fullstack'
   │
   ├─ Split submitted files into backend vs frontend by ticket_files paths
   │
   ├─ Phase 1: Backend
   │    SELECT kind, payload, hidden FROM test_cases
   │     WHERE ticket_id = $1 ORDER BY sort_order;
   │
   │    Dispatch each row by kind (stdio → executeCode, http → executeHttpTest).
   │    If any test fails → return early. Phase 2 does NOT run.
   │
   ├─ Phase 2: Frontend  (only reached if every backend test passed)
   │    SELECT s.*, json_agg(c.*) AS checks
   │      FROM scenarios s
   │      JOIN scenario_checks c ON c.scenario_id = s.id
   │     WHERE s.ticket_id = $1
   │     GROUP BY s.id ORDER BY s.sort_order;
   │
   │    Playwright headless, mock fetch returns scenario.mock_api
   │    (mock body equals what backend was supposed to return — pipeline contract).
   │
   └─ Persist one submissions row with results = { backend: [...], frontend: [...] }
```


```javascript
async function gradeFullStackTicket(ticket, submission) {
  const { backendFiles, frontendFiles } = splitSubmission(submission, ticket.files);

  // Phase 1: Backend
  const backendResults = await runBackendTicket(ticket.backend, backendFiles);
  if (backendResults.passed < backendResults.total) {
    return {
      phase:    'backend',
      complete: false,
      backend:  backendResults,
      frontend: null,
    };
  }

  // Phase 2: Frontend
  const frontendResults = await runFrontendScenarios(ticket.frontend.scenarios, frontendFiles);

  return {
    phase:    'frontend',
    complete: frontendResults.every(s => s.passed),
    backend:  backendResults,
    frontend: frontendResults,
  };
}
```

---

## Environment Variables

```env
JUDGE0_URL=http://your-judge0-instance:2358
JUDGE0_API_KEY=optional_if_auth_enabled
```

`DATABASE_URL` lives in [file-routing.md](file-routing.md) since the schema is shared.

---

## Key Rules

- Judge0 runs in a private network. Never expose it publicly.
- Hidden test cases are stored and evaluated server-side only. The expected output is never sent to the client.
- The frontend phase of a full-stack ticket uses a mock API, not the user's actual backend. The mock body must match the contract defined in the backend test cases — the pipeline owns this alignment.
- If the backend phase fails, the frontend phase does not run. Don't surface a partial frontend result; the contract isn't valid yet.
