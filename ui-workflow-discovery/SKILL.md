---
name: ui-workflow-discovery
description: >
  Discover connected UI workflows and verified reusable Playwright locators on
  web applications using Playwright MCP. Maps business workflows,
  pages, requirements, acceptance criteria, user journeys with evidence, UI
  validations, boundary rules, and positive/negative/boundary/validation scenarios
  for later automation. Produces evidence-linked Markdown report and versioned JSON
  handoff. Use for workflow discovery, Appian, React, Playwright MCP, locators,
  acceptance criteria, or user journeys. Supports React, Angular, Vue, Appian,
  server-rendered, and other browser-accessible applications. Does NOT generate Gherkin, feature files,
  step definitions, Page Objects, test suites, or API documentation.
---

# UI Workflow Discovery

## Mission

Discover **connected, goal-oriented workflows**, not isolated UI clicks, across
browser-accessible web applications.

Use Playwright MCP to:

- Navigate the target application through browser-visible behavior, regardless
  of frontend framework or server technology.
- Understand each page with screenshots and fresh accessibility/DOM observations.
- Identify workflow goals and workflow states.
- Capture requirements, business rules, validations, and acceptance criteria.
- Verify reusable Playwright locators while the relevant UI state is active.
- Explore positive, negative, boundary, and validation scenarios.
- Capture evidence for every important observation.
- Produce validated JSON handoff and Markdown workflow report.

## Completion boundary

This skill ends after workflow discovery, scenario specification, evidence collection, validation, and handoff.

**Do not:**

- Generate Gherkin, `.feature` files, step definitions, or Page Objects.
- Generate an application test suite or API documentation.
- Invoke a later feature-file generation skill.
- Invoke an old Appian crawler or HTML reporter.
- Modify files belonging to an old crawler.
- Perform bulk or destructive UI crawling.

Controlled workflow discovery only.

## Required resources

Before starting, read relative to this skill:

| Resource | Purpose |
|----------|---------|
| [references/discovery-procedure.md](references/discovery-procedure.md) | Phases, auth, traversal, approval, evidence, recovery |
| [references/locator-contract.md](references/locator-contract.md) | Locator strategies, uniqueness, actionability |
| [references/output-contract.md](references/output-contract.md) | Entities, traceability, provenance, readiness |
| [references/appian.md](references/appian.md) | Appian UI quirks (load after platform detect) |
| [references/react.md](references/react.md) | React SPA quirks (load after platform detect) |
| [assets/discovery.schema.json](assets/discovery.schema.json) | Canonical JSON schema v1.0.0 |
| [assets/discovery-starter.json](assets/discovery-starter.json) | Starter structure (not a completed example) |
| [assets/report-template.md](assets/report-template.md) | Report structure |
| [scripts/validate-discovery.mjs](scripts/validate-discovery.mjs) | Schema and semantic validation |
| [scripts/render-report.mjs](scripts/render-report.mjs) | Deterministic Markdown report |
| [scripts/locator-utils.mjs](scripts/locator-utils.mjs) | Approved locator recipe construction |

Do not use `eval` or unsafe browser execution.

## Inputs

### Required

| Input | Requirement |
|-------|-------------|
| Target URL | Application entry URL |
| Authentication | Native/local login, manual browser auth, or approved existing session |
| Username | Required for local auth; authorized role/identity only |
| Scope | Site-wide or specific workflow scope |

Never assume a prior tenant, record, or workflow is still valid.

### Optional

Requirements, test data, setup/cleanup rules, locale, viewport.

**Never** request or store passwords, MFA codes, bearer tokens, cookies, CSRF tokens, or other secrets.

### Scope rule

If the URL points to a record, action, or deep workflow: determine whether discovery covers only that workflow or the whole site. Ask only if scope is unclear.

### Default limits

Unless the user provides different approved limits:

- Maximum distinct states: **100**
- Maximum deliberate UI actions: **300**
- Maximum representative records per record type: **3**
- Normal wait timeout: **30,000 ms**

Record actual limits used in `discovery.json`.

## Operating rules

### Browser (MCP)

Before discovery, verify the environment supports navigation, accessibility/DOM snapshots, screenshots, UI interaction, and live locator inspection. Use **one** browser provider/context for the complete run.

Do not invent tool names, parameters, or time units. In Cursor, use the installed Playwright/browser MCP (e.g. `cursor-ide-browser`: navigate, snapshot, screenshot, click, type, fill; CDP for inspection when needed).

Never mix MCP locator references, IDs from another provider, or stale browser references. **Transient MCP references are not reusable locators.**

### Evidence

Screenshots aid layout understanding. Fresh accessibility/DOM snapshots establish UI targets. Never interact based only on screenshot coordinates, visual guesses, or unverified locators.

### State identity

A state needs meaningful application context: semantic page/route, active tab, dialog/form step, user role, relevant record/data. **A URL alone is not sufficient.**

### Unknown information

Use `null` or `unknown` when unverified. Use `not_applicable` only with evidence the item does not apply. Never convert unknown into false.

### Platform detection

After landing (post-auth), detect platform: **appian**, **react**, **angular**,
**vue**, **server_rendered**, or **unknown**. Set `run.platform` in JSON. Load a
platform reference only when the platform is recognized; otherwise use the
shared browser behavior and record `unknown`. Platform references supply UI
quirks and locator hints only; workflow rules, evidence, approval gates, and
output contracts remain universal.

## Run directory

Create a timestamped run under the project root:

`workflow-discovery-runs/<run-id>/`

```
<run-directory>/
├── screenshots/
├── snapshots/
├── discovery.json
└── WORKFLOW REPORT.md
```

Initialize `discovery.json` from [assets/discovery-starter.json](assets/discovery-starter.json). Set run ID, start time, target URL, scope, limits, locale, viewport, `status: in_progress`. **Never overwrite an older run.**

Remove starter placeholder notes only after information is verified.

## Workflow phases

Maintain **one active task** at a time:

`authenticate` → `inventory` → `discover workflow` → `verify locators` → `specify scenarios` → `validate` → `report` → `handoff`

Follow [references/discovery-procedure.md](references/discovery-procedure.md) for phase detail.

### Phase 1 — Initialize and authenticate

1. Create run directory and starter JSON.
2. Inspect login page before credentials: auth methods (native, SSO, MFA, session).
3. Use only approved authentication. Pause for manual SSO/MFA when required.
4. Verify auth with an **application-specific landmark** (not URL change alone).
5. Capture sanitized landing screenshot and snapshot. Never persist secrets or storage state.

### Phase 2 — Inventory and workflow goals

Inspect navigation, pages, tabs, tables, forms, dialogs, status/error regions. Record page metadata per [references/output-contract.md](references/output-contract.md). Define workflow goals with entry state, preconditions, role, data, completion criteria, observed path, and **unvisited candidate** branches (candidates only—not confirmed workflows).

### Phase 3 — Traverse and verify locators

Per path: re-establish starting state; assign IDs for state, element, locator, action. Build and verify locators per [references/locator-contract.md](references/locator-contract.md). Recheck after safe re-render or re-entry.

### Phase 4 — Approval gates

Before approval-required actions (create, edit, save, delete, process launch, export, upload, approval/rejection, publication, preference changes, task-completing close/cancel, etc.), obtain explicit user approval. Record an `approval` entity. If denied, mark branch blocked; do not bypass via alternate URLs.

On unexpected side effects: stop branch, record evidence, do not retry or delete server artifacts to undo.

### Phase 5 — One deliberate action

Before: current state, action ID, target, locator, risk, approval, input data. Perform **one** action; wait for bounded observable outcome (not fixed sleeps). After: screenshot, snapshot, messages, side effects. **Timeout = INCOMPLETE** (not success, not automatically cancelled).

### Phase 6 — Continue or stop

Checkpoint JSON after actions/branches. Update frontier and blockers.

### Phase 7 — Assertion targets

Capture headings, field values, enabled/disabled, messages, grids, empty states, completion indicators for later automation.

### Phase 8 — Requirements and scenarios

Per page: requirements with `confirmed` | `proposed` | `unknown` | `conflicting` and evidence. **Observed UI behavior is not automatically a confirmed business rule.**

Scenarios: unique ID, title, steps linked to actions/states/locators, test data, expected/postconditions, priority/severity with rationale, review status. No duplicate test cases for the same journey.

### Phase 9 — Coverage

Per page classify positive, negative, boundary, validation as `applicable` | `not_applicable` | `unknown`, with observed/proposed cases and gaps.

### Phase 10 — Safe probing

Probe only safe non-mutating cases without approval. Do not invent limits, messages, or rules. Record conflicts between requirements and observed behavior separately.

### Phase 11 — Final status

Set `status`: `complete` | `partial` | `blocked`. Record finish time, frontier, limitations, blockers. Review evidence for sensitive data; mask or omit.

### Phase 12 — Validate JSON

From skill root or with absolute paths:

```bash
node scripts/validate-discovery.mjs <absolute-path-to-discovery.json>
```

Do not claim validation succeeded if not run.

### Phase 13 — Render report

```bash
node scripts/render-report.mjs <absolute-path-to-discovery.json>
```

Generates `WORKFLOW REPORT.md` in the run directory from canonical JSON. No `--overwrite` unless permitted.

### Phase 14 — Dependency failure

If Node is unavailable: preserve JSON, mark validation/rendering blocked, explain blocker. Do not install dependencies or change MCP config to complete the skill.

## Final handoff

Provide:

- Paths to `WORKFLOW REPORT.md` and `discovery.json`
- Verified counts (pages, workflow goals, states, actions, locators, scenarios, screenshots, gaps, blocked branches)
- Main findings: workflows, requirements, validations, boundaries, locators, blockers
- Readiness: `ready` | `review_required` | `blocked` (do not overclaim)
- Outstanding: approvals, requirements, unvisited branches, locator/validation gaps, environment blockers

Then **STOP**. Do not generate tests or invoke downstream skills.
