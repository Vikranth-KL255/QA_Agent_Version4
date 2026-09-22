# Discovery procedure

Detailed phases for UI workflow discovery. SKILL.md defines the checklist; this document expands execution, recovery, and probing.

## Authentication

### Read login page first

Before credentials:

- Identify available methods: native, SSO, MFA, existing session.
- Use only the approved method.

### Do not

- Repeatedly attempt failed logins.
- Bypass MFA.
- Force native auth when SSO is required.
- Silently switch user identities.
- Infer permissions from username alone.
- Store credentials in discovery artifacts.

### Verify success

Confirm with an application landmark: intended app open, intended identity, expected post-login UI. URL change or login page disappearance alone is insufficient.

If needed, restore the original entry URL after authentication.

### Capture

- Sanitized landing screenshot
- Sanitized accessibility/DOM snapshot
- Authentication observation (method, landmark used)

Never persist passwords, MFA codes, cookies, storage state, authorization headers, bearer tokens, CSRF tokens, or login request bodies.

## Safe state traversal

### Re-establish starting state

Before each meaningful path:

- Restore correct starting state.
- Verify required data conditions.
- Confirm page/tab/dialog/form step.
- Assign or reuse IDs: state, element, locator, action.

### Navigation hygiene

- Prefer in-app navigation that matches user journeys.
- Avoid deep-link hopping to skip preconditions unless scope explicitly allows it.
- After back/cancel/reset, re-verify state identity before recording locators.

## Approval gates

### Approval-required actions

Treat as approval-required unless non-mutating behavior is already established:

- Create, edit, save, delete
- Process launch, document generation, export, upload
- Approval, rejection, publication
- Persistent preference changes
- Potentially auto-saving inputs
- Task-completing close or cancel

Platform adapters note platform-specific commit timing (e.g. Appian Create).

### Approval request content

Obtain explicit approval covering:

- Workflow name
- Environment
- Exact action IDs
- Target test data
- Expected effect categories
- Maximum attempted operations
- Cleanup expectations

Record as an `approval` entity. Failed or incomplete attempts count toward the limit.

### New approval required when

- New side effect, target, workflow, or data set
- Repeated operation beyond approved scope

If denied: mark branch `blocked`, record denial, preserve evidence. Do not search alternate URLs to bypass.

### Unexpected side effects

Stop the branch. Record what happened. Preserve evidence. Do not retry, delete server artifacts, modify records to compensate, or assume navigation away cancelled backend work.

## Probing

When requirements are incomplete:

- Continue discovery using observed behavior as evidence.
- Propose potential acceptance criteria; record review questions.
- Probe only safe, non-mutating negative/validation cases.
- Use approval gates for risky actions.

### Boundary probing

When limits are documented: test below, at, and above the limit.

When limit is unknown: record as unresolved. Do not invent character limits, permission rules, error messages, required fields, or completion rules.

### Conflicts

If behavior contradicts a confirmed requirement:

- Expected behavior: (requirement)
- Observed behavior: (application)
- Status: `conflicting`

Do not silently reconcile.

## Evidence collection

### Per important observation

- Screenshot (sanitized)
- Fresh snapshot (sanitized)
- Relative paths under run directory
- Link evidence IDs from pages, states, actions, locators, requirements

### Before sensitive capture

Mask credentials, tokens, PII where possible. If safe capture is impossible, record omission.

### After each deliberate action

- Start/end time
- From-state, to-state
- Action, input data, locator, wait condition
- Actual vs expected outcome
- Validation/error messages, side effects, assertion targets

## Recovery procedures

| Situation | Action |
|-----------|--------|
| Stale MCP ref | Fresh snapshot; rebuild locator; do not reuse old ref |
| Unexpected modal | Snapshot; identify dismiss/safe exit; record blocker if stuck |
| Auth expired | Stop mutating paths; re-auth with user; new auth observation |
| Rate limit / 5xx | Record environment blocker; checkpoint JSON; partial status |
| Wrong role/tenant | Stop; record blocker; do not continue with wrong identity |
| Action timeout | Mark action `incomplete`; do not mark success |
| Locator not unique | Change recipe per locator contract; do not blind `.first()` |

## Checkpointing

After every action or branch:

- Update canonical `discovery.json` in the run directory.
- Preserve evidence files.
- Update workflow frontier and blockers.

Do not relaunch side-effecting workflows solely to prove locator reusability.

## Inventory detail

For each observed page record:

- Page name, purpose, route, entry path, user role
- Visible/read-only/required/optional fields and controls
- Defaults, options, constraints, conditional sections
- Validation, error, empty, async/pending states

Before classifying a control, inspect accessible name, label, title, tooltip, and surrounding context.

## Workflow goals

Each goal includes:

- Goal statement
- Entry state
- Preconditions
- Required role and data
- Expected completion criteria
- Observed workflow path (action/state sequence)
- Unvisited candidate branches (not confirmed)

Do not claim a workflow exists because a button suggests it might.
