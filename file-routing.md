# backlogged — File Routing

## Overview

The platform presents users with engineering tickets backed by real codebases. When a user starts a ticket, only the files relevant to that specific problem are read from the database and delivered to the editor. The user edits those files and submits them for grading. The execution path that runs the user's code depends on the ticket type, and lives in a different doc:

- Frontend tickets → [frontend-execution.md](frontend-execution.md) (Sandpack)
- Backend tickets → [backend-execution.md](backend-execution.md) (Judge0)
- Full-stack tickets → [backend-execution.md](backend-execution.md) (Judge0 → Sandpack chain)

This doc covers everything *before* the execution layer: how files get from the database into the editor, what the editor does with them, and how a submission gets validated and persisted.

File snapshots and ticket metadata are seeded into the database by the backlogged pipeline (see [BACKLOGGED_PIPELINE.md](BACKLOGGED_PIPELINE.md)) — the runtime app never fetches from GitHub.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT (Browser)                         │
│                                                                 │
│  ┌──────────────┐   ┌──────────────────┐   ┌───────────────┐  │
│  │  Code Editor │   │  Sandpack Preview│   │  Judge0       │  │
│  │  (CodeMirror)│   │  (Frontend/FS)   │   │  Terminal     │  │
│  └──────────────┘   └──────────────────┘   │  (Backend/FS) │  │
│                                             └───────────────┘  │
└─────────────┬───────────────────────────────────┬──────────────┘
              │                                   │
              ▼                                   ▼
┌─────────────────────────┐         ┌─────────────────────────┐
│     Your API Server     │         │      Judge0 (self-       │
│                         │         │      hosted or cloud)    │
│  - Ticket resolution    │         │                          │
│  - File extraction      │         │  Executes backend code   │
│  - Test case storage    │         │  in isolated containers  │
│  - Submission grading   │         │  Returns stdout, stderr, │
│                         │         │  exit code, runtime      │
└─────────┬───────────────┘         └─────────────────────────┘
          │
          ▼
┌─────────────────────────┐
│   Postgres Database     │
│                         │
│  Tickets, file          │
│  snapshots, test cases, │
│  scenarios, and         │
│  submissions all live   │
│  here. Seeded offline   │
│  by the backlogged      │
│  pipeline.              │
└─────────────────────────┘
```

---

## Ticket Surfaces

Two orthogonal axes describe a ticket:

- **`type`** — what kind of work the user is doing: `bug`, `feature`, `refactor`, `edge_case`. Gemini classifies this at generation time. It's metadata for filtering/UX, not for routing.
- **`surface`** — what execution layer runs the user's code: `frontend`, `backend`, `fullstack`. This is what the submit endpoint switches on.

| Surface | Execution | Testing Method | Doc |
|---|---|---|---|
| Frontend | Sandpack | Scenario-based DOM checks with mocked API | [frontend-execution.md](frontend-execution.md) |
| Backend | Judge0 | stdin/stdout or HTTP request test cases | [backend-execution.md](backend-execution.md) |
| Full Stack | Judge0 → Sandpack | Backend phase must pass before frontend phase runs | [backend-execution.md](backend-execution.md) |

MVP ships frontend tickets only — see [mvp-scope.md](mvp-scope.md). The schema and routing in this doc support all three types so v2 work needs no migration.

---

## File Routing

### The Problem

File snapshots are stored in the database by the pipeline. Users must only see the files required to complete their specific ticket — nothing else. A user fixing a button on a settings page should not have access to authentication logic, database models, or unrelated components.

### Ticket Config — File Definition

Every ticket row in the database includes a `codebase` JSONB column containing the file snapshots, and a `ticket_files` table that defines which of those files are exposed and whether each is editable or read-only.

```json
{
  "ticketId": "TICK-107",
  "type": "bug",
  "surface": "frontend",
  "title": "Fix the broken Submit button on the settings page",
  "files": [
    {
      "path": "src/pages/Settings/SettingsPage.jsx",
      "editable": true
    },
    {
      "path": "src/pages/Settings/SettingsPage.module.css",
      "editable": true
    },
    {
      "path": "src/components/Button/Button.jsx",
      "editable": false
    },
    {
      "path": "src/components/Button/Button.module.css",
      "editable": false
    }
  ]
}
```

Read-only files are shown in the editor with a lock indicator so the user understands the surrounding context, but cannot modify them. Only `editable: true` files are submitted for grading.

### File Extraction — API Endpoint

When a user starts a ticket, your server reads the file snapshots from the database and returns them as a flat JSON map. No GitHub calls happen at runtime.

Routes accept the human-readable `slug` (e.g. `TICK-107`). The server resolves slug → UUID once at request entry; every downstream query and join uses the UUID.

```
GET /api/tickets/:slug/files
Authorization: Bearer <user_token>
```

```json
{
  "ticketId": "TICK-107",
  "type": "bug",
  "surface": "frontend",
  "language": null,
  "files": {
    "src/pages/Settings/SettingsPage.jsx": {
      "content": "import React from 'react';\n...",
      "editable": true
    },
    "src/pages/Settings/SettingsPage.module.css": {
      "content": ".container { ... }",
      "editable": true
    },
    "src/components/Button/Button.jsx": {
      "content": "export const Button = ...",
      "editable": false
    }
  },
  "testConfig": { ... }
}
```

**Server-side file read (Node.js example):**

```javascript
async function extractTicketFiles(slug) {
  // Resolve slug → UUID first. Every join below uses the UUID.
  const { rows: [{ id: ticketId }] } = await db.query(
    `SELECT id FROM tickets WHERE slug = $1`,
    [slug]
  );

  const ticket = await db.query(
    `SELECT tf.file_path, tf.editable, t.codebase
     FROM ticket_files tf
     JOIN tickets t ON t.id = tf.ticket_id
     WHERE tf.ticket_id = $1`,
    [ticketId]
  );

  const results = {};
  for (const row of ticket.rows) {
    const fileEntry = row.codebase.files.find(f => f.path === row.file_path);
    results[row.file_path] = {
      content:  fileEntry.content,
      editable: row.editable,
    };
  }

  return results;
}
```

---

## Editor

The editor receives the file map from the API and builds a tab per file. Only editable files have an active CodeMirror instance. Read-only files render with `readOnly: true` and a visual lock indicator in the tab bar.

### File Tab Display

```
[ SettingsPage.jsx ]  [ SettingsPage.css ]  [ Button.jsx 🔒 ]  [ Button.css 🔒 ]
```

### CodeMirror Setup

```javascript
const modeMap = {
  '.jsx':  'jsx',
  '.js':   'javascript',
  '.ts':   'text/typescript',
  '.tsx':  'text/typescript-jsx',
  '.css':  'css',
  '.py':   'python',
  '.java': 'text/x-java',
  '.html': 'htmlmixed',
};

function getMode(filePath) {
  const ext = filePath.slice(filePath.lastIndexOf('.'));
  return modeMap[ext] ?? 'text/plain';
}

CodeMirror.fromTextArea(textarea, {
  lineNumbers: true,
  theme:       'dracula',
  mode:        getMode(filePath),
  readOnly:    !file.editable,
  tabSize:     2,
});
```

### Tracking Edits

Only editable files are tracked. When the user submits, collect current editor values for editable files only:

```javascript
function getSubmission(files, editors) {
  const submission = {};
  for (const [path, file] of Object.entries(files)) {
    if (file.editable) {
      submission[path] = editors[path].getValue();
    }
  }
  return submission;
}
```

---

## Submission Flow

```
User clicks Submit
       │
       ▼
POST /api/tickets/:slug/submit
  body: { files: { "src/path/file.jsx": "<content>", ... } }
       │
       ├─ Validate only editable files are included
       │
       ├─ Route by ticket.surface to the execution layer:
       │    ├─ frontend  → see frontend-execution.md (Sandpack scenarios)
       │    ├─ backend   → see backend-execution.md  (Judge0 test cases)
       │    └─ fullstack → see backend-execution.md  (Judge0 → Sandpack chain)
       │
       └─ Persist result to submissions table
```

### Validating Editable Files Only

```javascript
function validateSubmission(submission, ticketFiles) {
  const editablePaths = new Set(
    Object.entries(ticketFiles)
      .filter(([_, f]) => f.editable)
      .map(([path]) => path)
  );

  for (const path of Object.keys(submission)) {
    if (!editablePaths.has(path)) {
      throw new Error(`File not editable: ${path}`);
    }
  }
}
```

Read-only files are delivered to the editor for context but their content is discarded on submission — the server uses the snapshot stored in the `codebase` column. This means a user cannot pretend they edited a locked file by re-sending its content.

---

## Database Schema

This is the full shared schema. Frontend and backend execution docs reference these tables but do not redefine them.

```sql
-- Human-readable ticket numbering, used in URLs and UI (e.g. TICK-107).
-- UUID is still the primary key and the target of every foreign key.
CREATE SEQUENCE ticket_slug_seq START 1;

-- Tickets (seeded by the backlogged pipeline)
CREATE TABLE tickets (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug                 TEXT UNIQUE NOT NULL
                       DEFAULT ('TICK-' || lpad(nextval('ticket_slug_seq')::text, 3, '0')),
  title                TEXT NOT NULL,
  description          TEXT,
  acceptance_criteria  TEXT NOT NULL,
  type                 TEXT NOT NULL CHECK (type IN ('bug', 'feature', 'refactor', 'edge_case')),
  surface              TEXT NOT NULL CHECK (surface IN ('frontend', 'backend', 'fullstack')),
  difficulty           TEXT CHECK (difficulty IN ('easy', 'medium', 'hard')),
  sandpack_template    TEXT,
  backend_language     TEXT,
  codebase             JSONB NOT NULL,  -- full file snapshots, shape: { "files": [{ "path": "...", "content": "..." }] }
  explain_md           TEXT NOT NULL,
  license              TEXT NOT NULL,
  created_at           TIMESTAMPTZ DEFAULT NOW()
);

-- Files exposed per ticket
CREATE TABLE ticket_files (
  id         SERIAL PRIMARY KEY,
  ticket_id  UUID REFERENCES tickets(id) ON DELETE CASCADE,
  file_path  TEXT NOT NULL,
  editable   BOOLEAN NOT NULL DEFAULT FALSE
);

-- Backend test cases.
-- Polymorphic payload pattern: kind discriminates shape, payload holds it.
--   kind='stdio' → payload = { "input": "...", "expected": "..." }
--   kind='http'  → payload = { "request": {method, path, headers, body},
--                              "expected_status": 200,
--                              "expected_body": { ... } }
-- The CHECK constraint enforces the per-kind shape at write time so the grader
-- never sees a malformed row.
CREATE TABLE test_cases (
  id          SERIAL PRIMARY KEY,
  ticket_id   UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('stdio', 'http')),
  payload     JSONB NOT NULL,
  hidden      BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INT NOT NULL DEFAULT 0,
  CHECK (
    (kind = 'stdio'
       AND payload ? 'input'
       AND payload ? 'expected')
    OR
    (kind = 'http'
       AND payload ? 'request'
       AND payload ? 'expected_status')
  )
);
CREATE INDEX test_cases_ticket_idx ON test_cases (ticket_id, sort_order);

-- Frontend scenarios
CREATE TABLE scenarios (
  id          SERIAL PRIMARY KEY,
  ticket_id   UUID REFERENCES tickets(id) ON DELETE CASCADE,
  name        TEXT,
  mock_api    JSONB,
  setup       JSONB,
  action      JSONB,
  sort_order  INT
);

-- Checks per scenario
CREATE TABLE scenario_checks (
  id           SERIAL PRIMARY KEY,
  scenario_id  INT REFERENCES scenarios(id) ON DELETE CASCADE,
  selector     TEXT,
  check_type   TEXT,
  check_text   TEXT,
  label        TEXT,
  sort_order   INT
);

-- User submissions
CREATE TABLE submissions (
  id           SERIAL PRIMARY KEY,
  ticket_id    UUID REFERENCES tickets(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  files        JSONB,
  status       TEXT,
  results      JSONB,
  submitted_at TIMESTAMP DEFAULT NOW()
);

-- Completed tickets per user (v1)
CREATE TABLE completed_tickets (
  user_id       UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ticket_id     UUID REFERENCES tickets(id) ON DELETE CASCADE,
  completed_at  TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (user_id, ticket_id)
);
```

---

## Environment Variables

Routing layer only. Execution-specific env vars live in the corresponding execution doc.

```env
DATABASE_URL=postgresql://user:pass@host:5432/dbname
```

---

## Key Rules

- File snapshots are stored in the database by the pipeline. The server reads from the DB when a user starts a ticket — no GitHub calls happen at runtime.
- Read-only files are delivered to the editor for context but their content is discarded on submission — the server uses the snapshot stored in the `codebase` column.
- The `submissions` table records every attempt. `completed_tickets` records only the first fully-passing submission per (user, ticket) pair.
- Hidden test cases and grading internals live behind the execution layer — see [frontend-execution.md](frontend-execution.md) and [backend-execution.md](backend-execution.md).
