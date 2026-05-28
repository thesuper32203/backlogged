# backlogged — Frontend Execution

## Overview

This doc covers how frontend tickets run and how they are graded. The file-delivery and editor layer is shared with all ticket types and lives in [file-routing.md](file-routing.md). The full system architecture and ticket-type breakdown live in [arch-overview.md](arch-overview.md).

Frontend tickets are the only ticket type that ships in MVP — see [mvp-scope.md](mvp-scope.md). The execution model is:

1. The user edits files in the workspace editor (CodeMirror tabs).
2. Sandpack renders a live preview in the browser while the user works.
3. On submit, the server runs each scenario in Playwright headless against the user's submitted files.
4. Each scenario injects a mock `fetch`, performs an action, and inspects the DOM.
5. Per-check pass/fail results are written to the `submissions` table. If every check passes, the ticket is marked complete.

---

## Why Sandpack

Sandpack (by CodeSandbox) runs a full dev environment in the browser. It handles npm installs, module bundling, and hot reload without a server. It works for plain HTML/CSS/JS and for React, Vue, Svelte, or any other framework — the execution path is identical, only the template changes.

This gives the live preview during editing for free. The same files Sandpack consumes are also what the server-side grader uses, so there is no divergence between "what the user sees" and "what gets graded."

---

## Setup

```bash
npm install @codesandbox/sandpack-react
```

---

## Rendering the Editor + Preview

```jsx
import { Sandpack } from '@codesandbox/sandpack-react';

function FrontendRunner({ ticketFiles, template }) {
  // Convert your file map to Sandpack's format
  const sandpackFiles = {};
  for (const [path, file] of Object.entries(ticketFiles)) {
    sandpackFiles[path] = {
      code:     file.content,
      readOnly: !file.editable,
    };
  }

  return (
    <Sandpack
      template={template}   // 'react' | 'vue' | 'vanilla' | 'static'
      files={sandpackFiles}
      options={{
        showNavigator:  true,
        showLineNumbers: true,
        editorHeight:   '100%',
        layout:         'preview',   // editor left, preview right
      }}
      theme="dark"
    />
  );
}
```

`ticketFiles` is the response from `GET /api/tickets/:ticketId/files` — see [file-routing.md](file-routing.md).

---

## Template Selection

The ticket config specifies the template. The pipeline sets this based on the repo's tech stack when the ticket is generated:

```json
{
  "sandpackTemplate": "react"
}
```

| Stack | Template |
|---|---|
| Plain HTML/CSS/JS | `"static"` |
| React | `"react"` |
| React + TypeScript | `"react-ts"` |
| Vue | `"vue"` |
| Svelte | `"svelte"` |
| Vanilla JS with bundler | `"vanilla"` |

The `sandpack_template` column on the `tickets` table (see schema in [file-routing.md](file-routing.md)) stores this value.

---

## Scenario Testing

Frontend tickets are validated by running scenarios: inject a mock `fetch`, optionally pre-fill inputs, trigger a user action, inspect the DOM.

Each scenario is one row in the `scenarios` table with its checks in `scenario_checks`. The pipeline generates these alongside the ticket.

### Scenario Config

Stored in the DB per ticket. The runtime shape sent to the grader looks like:

```json
{
  "scenarios": [
    {
      "name": "Button submits form correctly",
      "mockApi": {
        "status": 200,
        "body": { "success": true }
      },
      "setup": [
        { "selector": "#username", "value": "john_doe" }
      ],
      "action": { "type": "click", "selector": "#submit-btn" },
      "checks": [
        { "selector": "#success-msg", "type": "visible",  "label": "Success message shown" },
        { "selector": "#error-msg",   "type": "hidden",   "label": "Error message hidden" }
      ]
    },
    {
      "name": "API failure shows error",
      "mockApi": {
        "status": 500,
        "body": {}
      },
      "action": { "type": "click", "selector": "#submit-btn" },
      "checks": [
        { "selector": "#error-msg",   "type": "visible",   "label": "Error message shown on 500" },
        { "selector": "#success-msg", "type": "hidden",    "label": "Success message hidden" }
      ]
    }
  ]
}
```

### Running a Scenario

Each scenario runs in an isolated headless browser context. A mock `fetch` is injected before user code runs so all API calls are intercepted and controlled. The example below is the in-browser iframe variant used for the live preview; the production grader uses the same logic running under Playwright server-side.

```javascript
async function runScenario(scenario, userFiles) {
  const mockFetchScript = `
    window.fetch = (url, opts) => new Promise(resolve => {
      setTimeout(() => {
        const m = ${JSON.stringify(scenario.mockApi)};
        resolve({
          ok:     m.status >= 200 && m.status < 300,
          status: m.status,
          json:   () => Promise.resolve(m.body),
          text:   () => Promise.resolve(JSON.stringify(m.body)),
        });
      }, 60);
    });
  `;

  const iframe = buildSandboxIframe(userFiles, mockFetchScript);
  document.body.appendChild(iframe);

  await waitForLoad(iframe);

  // Setup: pre-fill inputs
  for (const s of (scenario.setup ?? [])) {
    const el = iframe.contentDocument.querySelector(s.selector);
    if (el) el.value = s.value;
  }

  // Action: click/submit/etc.
  if (scenario.action?.type === 'click') {
    iframe.contentDocument.querySelector(scenario.action.selector)?.click();
  }

  // Wait for async operations to settle
  await sleep(700);

  // Check DOM
  const results = scenario.checks.map(check => runCheck(check, iframe));

  document.body.removeChild(iframe);
  return results;
}

function runCheck(check, iframe) {
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  const el  = doc.querySelector(check.selector);

  switch (check.type) {
    case 'contains':
      return {
        ...check,
        pass:   el?.textContent.includes(check.text) ?? false,
        reason: el ? `Got: "${el.textContent.trim().slice(0, 60)}"` : `${check.selector} not found`,
      };
    case 'visible':
      return {
        ...check,
        pass:   el ? win.getComputedStyle(el).display !== 'none' : false,
        reason: `${check.selector} is not visible`,
      };
    case 'hidden':
      return {
        ...check,
        pass:   !el || win.getComputedStyle(el).display === 'none',
        reason: `${check.selector} is visible but should be hidden`,
      };
    case 'empty-or-hidden':
      return {
        ...check,
        pass:   !el || win.getComputedStyle(el).display === 'none' || el.textContent.trim() === '',
        reason: `${check.selector} has content when it should be empty`,
      };
  }
}
```

### Supported Check Types

| Type | Passes when |
|---|---|
| `contains` | Element's text content includes the given string |
| `visible` | Element exists and is not hidden |
| `hidden` | Element does not exist or `display: none` |
| `empty-or-hidden` | Element is hidden or has no text content |
| `value` | Input element's value matches the given string |
| `count` | Number of matching elements equals expected count |

New check types should not be added casually — every new check type the grader supports is one more thing the pipeline's Gemini prompt has to know how to emit. Keep the surface small.

---

## Grading Flow

The submission endpoint routes frontend tickets here:

```
POST /api/tickets/:ticketId/submit  (type === 'frontend')
   │
   ├─ Validate only editable files included           (file-routing.md)
   │
   ├─ Load scenarios + checks for this ticket
   │
   ├─ For each scenario:
   │    ├─ Launch Playwright headless context
   │    ├─ Inject mock fetch from scenario.mockApi
   │    ├─ Render submitted files (Sandpack template applied)
   │    ├─ Apply scenario.setup (pre-fill inputs)
   │    ├─ Trigger scenario.action
   │    ├─ Wait for async settle
   │    └─ Run each check, collect pass/fail
   │
   ├─ Aggregate: passed = every check in every scenario passed
   │
   ├─ Insert submissions row with full results JSONB
   │
   └─ If passed: upsert into completed_tickets
```

The grader is deterministic. Same submission → same result. Don't add randomness, real network calls, or wall-clock dependencies to the grading path.

---

## Key Rules

- The grader runs server-side via Playwright headless. The in-browser Sandpack preview is for the user's feedback loop only — it never affects grading.
- The frontend scenario uses a mock `fetch` by default. For full-stack tickets, the mock body must match what the backend test cases expect — see [backend-execution.md](backend-execution.md).
- Every check has a human-readable `label`. The client renders this label next to its pass/fail icon, so labels must read as user-facing copy, not internal IDs.
- Scenarios run in parallel where possible. Do not write checks that depend on shared state across scenarios.
