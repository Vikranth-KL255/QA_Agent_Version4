# Universal QA Agent Framework Guide

This project provides a reusable browser QA workflow for web applications. It
uses Playwright MCP for AI-guided discovery, Gherkin for business-readable test
specifications, and Playwright/Cucumber for execution.

## Architecture

```
Application URL + scope + approved role
        |
        v
Playwright MCP and ui-workflow-discovery
        |
        v
workflow-discovery-runs/<run>/discovery.json
        |
        v
gherkin-feature-authoring
        |
        v
feature_specs/<run>/*.feature + handoff.json
        |
        v
qa-engine pipeline
        |
        v
Playwright/Cucumber results and evidence
```

The framework is browser-based and is intended for React, Angular, Vue, Appian,
server-rendered, and other browser-accessible applications. It does not
assume that all applications have the same pages, selectors, roles, or login
flow. No application URL, credentials, or selectors are built into the code.

Two shared modules keep the stages consistent:

- `qa-engine/login.mjs` finds and submits a native login form. Discovery,
  `npm run auth`, and the `the user is authenticated` step all use it.
- `qa-engine/locators.mjs` finds controls by business name. Discovery verifies
  every element with the same strategies the Gherkin steps use at run time.

For a worked example on the public OrangeHRM demo, see
[OrangeHRM demo](#orangehrm-demo) below.

## One-time setup

Run these commands from the project root:

```powershell
cd E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4
npm install
npx playwright install
```

Reload VS Code after confirming `.vscode/mcp.json` exists. In Copilot Chat,
select Agent mode and enable the browser tools. The available names may be
`navigatePage`, `readPage`, `screenshotPage`, `clickElement`, `typeInPage`, and
`runPlaywrightCode`.

Check the local commands and run the unit tests:

```powershell
npm run qa -- help
npm run auth -- --help
npm run discover -- --help
npm run gherkin -- --help
npm run pipeline -- --help
npm run test:unit
npm run test -- --env qa
```

`npm run test:unit` runs the schema, validator, report, generator, and verifier tests.
It also checks that every step phrase the generator can write has a matching
step definition in `qa-engine/gherkin-steps.mjs`.

### Select an execution environment

The smoke command accepts `qa`, `staging`, or `production`; it defaults to QA.
It opens the selected base URL in Playwright and checks for a successful HTTP
response. It validates the environment's credential variables before browser
launch, but does not submit a login form.

```powershell
npm run test -- --env qa
npm run test -- --env staging
npm run test -- --env production
```

Set the matching credentials in environment variables or CI secrets:
`QA_ADMIN_USERNAME` / `QA_ADMIN_PASSWORD`,
`STAGING_ADMIN_USERNAME` / `STAGING_ADMIN_PASSWORD`, and
`PROD_ADMIN_USERNAME` / `PROD_ADMIN_PASSWORD`.

For local runs, `qa.config.local.json` can define the QA environment override:

```json
{
  "environment": {
    "name": "qa",
    "baseUrl": "https://qa.example.invalid",
    "credentialSources": {
      "admin": {
        "usernameEnv": "QA_ADMIN_USERNAME",
        "passwordEnv": "QA_ADMIN_PASSWORD"
      }
    }
  }
}
```

For staging and production, copy
`project-config/environments.example.json` to the ignored
`project-config/environments.json` and replace its clearly marked
`.example.invalid` base URLs. An optional `--url <url>` overrides the selected
environment's URL for a single run. Reports include the environment, a
sanitized base URL, and credential variable names only; secret values are not
logged or stored.

Gherkin and pipeline runs support controlled locator recovery through
`--self-healing-mode off|observe|safe-auto|approval-required`. The legacy
`--self-heal` flag selects `safe-auto`. Recovery is limited to action-step
locator resolution. It does not alter business intent or assertions, and it
never writes locator changes to source files. Every proposal is reviewable in
the run artifacts and the HTML **Self-Healing Decision** section. See
[`qa-engine/README.md`](qa-engine/README.md) for the mode details and review flow.

## Copilot UI design skill

The repository includes Taste design guidance at
[`.github/skills/taste/SKILL.md`](.github/skills/taste/SKILL.md). Copilot can
use it when creating or revising user-facing interfaces, including the HTML
execution reports. It does not change QA discovery, test execution, or
report-generation behavior by itself.

The execution report presents run timing, feature coverage, scenario and step
results, and failure evidence. Its browser view supports search, status/feature/
tag filters, sorting, page-size selection, and pagination for large suites.
Use **Print complete report** to print every scenario.

## Switching to a new project

If you are reusing the same framework for another app, you do not need to
remove the framework code itself. Clear the generated project artifacts and then
point the config at the new app.

```powershell
npm run reset
npm run setup
# or edit project-config/qa.config.json
```

`npm run reset` removes the generated discovery data, generated feature specs,
local run folders, and local project-specific files such as `.env.local` and
`project-config/qa.config.local.json` while leaving the reusable QA engine
intact. It does not remove repository-level skills under `.github/skills/`.

## Configure an application

### Manual setup (direct CLI usage)

For one-off discovery runs, copy the example config:

```powershell
Copy-Item qa.config.example.json qa.config.local.json
```

Example local configuration:

```json
{
  "application": {
    "name": "OrangeHRM demo",
    "url": "https://example.com/login",
    "scope": "full-application",
    "role": "approved-test-role"
  },
  "authentication": {
    "type": "native"
  },
  "environment": {
    "name": "qa",
    "baseUrl": "https://qa.example.invalid",
    "credentialSources": {
      "admin": {
        "usernameEnv": "QA_ADMIN_USERNAME",
        "passwordEnv": "QA_ADMIN_PASSWORD"
      }
    }
  }
}
```

`qa.config.local.json` is ignored by Git. Store credentials in environment
variables or the ignored `.env.local` file, never as values in JSON:

```powershell
Set-Content .env.local "QA_ADMIN_USERNAME=approved-user`nQA_ADMIN_PASSWORD=approved-password"
```

### Project setup (with GitHub Actions CI/CD)

For repeatable, automated testing via GitHub Actions:

```powershell
npm run setup
# Prompts for: app name, URL, credentials env vars, max pages, workers
# Creates: project-config/qa.config.json
```

Customize `project-config/qa.config.json`:

```json
{
  "application": {
    "name": "My App",
    "url": "https://myapp.com/login",
    "locale": "en-US"
  },
  "authentication": {
    "usernameEnv": "QA_ADMIN_USERNAME",
    "passwordEnv": "QA_ADMIN_PASSWORD",
    "strategy": "native"
  },
  "discovery": { "maxPages": 25 },
  "execution": { "parallel": 4 },
  "testData": { "searchKeywords": [], "recordIds": [] }
}
```

On GitHub, set secrets:
- `QA_ADMIN_USERNAME` = approved username
- `QA_ADMIN_PASSWORD` = approved password

The checked-in GitHub Actions workflow still maps legacy `QA_USERNAME` and
`QA_PASSWORD` secrets. Update its mapping and command before relying on these
environment-specific names in CI.

When you push to `main` or `develop`, GitHub Actions automatically:
1. Discovers workflows
2. Generates Gherkin features
3. Runs tests in parallel
4. Posts results to PR comments
5. Saves reports locally

For company environments, replace Git secrets with a secret manager. Do not send credentials in Chat.

See [project-config/README.md](project-config/README.md) for detailed customization (custom login, selectors, test data).

Environment-aware discovery, `npm run auth`, and Gherkin execution resolve
credentials from the selected environment's variable references:

- **QA:** `QA_ADMIN_USERNAME` and `QA_ADMIN_PASSWORD`
- **Staging:** `STAGING_ADMIN_USERNAME` and `STAGING_ADMIN_PASSWORD`
- **Production:** `PROD_ADMIN_USERNAME` and `PROD_ADMIN_PASSWORD`

The older `authentication.username` setting is not used by environment-aware
runs. Do not place username, password, or token values in configuration files.

`application.url` is the default `--url` for `npm run discover`. Set
`QA_ROLE` to label the role recorded in discovery output.

## Authenticate

For a native username/password form:

```powershell
npm run auth -- `
  --config qa.config.local.json `
  --storage-state qa-runs/active-auth.json
```

The generic adapter detects common username, email, password, and sign-in
controls. It verifies that the login form disappears after submission. SSO,
MFA, CAPTCHA, rejected credentials, or an ambiguous form stop the run and
require a manual or organization-approved authentication flow.

The saved storage state may contain cookies and tokens. Use it only for the
approved application and never commit it.

After authentication, reload VS Code and select the
`playwright-authenticated` MCP server. It loads `qa-runs/active-auth.json`
into the MCP browser context. Use the plain `playwright` server for public or
unauthenticated discovery. Replace the active session when switching
applications and delete it after the run.

## Discover workflows

Use Copilot Chat in Agent mode with the `ui-workflow-discovery` skill. Provide:

- The application URL or the URL from `qa.config.local.json`.
- Scope: one workflow or the full application.
- Approved user role.
- Authentication method or approved session.
- Safe test data and action limits.

Use a prompt like:

```text
Use the ui-workflow-discovery skill.
Inspect the configured application using Playwright browser tools.
Use the approved authenticated session if available.
Discover connected workflows, pages, states, elements, locators, validations,
positive/negative/boundary coverage, evidence, and blockers.
Do not generate Gherkin yet. Do not perform destructive actions without approval.
```

Expected output:

```text
workflow-discovery-runs/<run-id>/
├── discovery.json
├── WORKFLOW REPORT.md
├── screenshots/
└── snapshots/
```

The implemented bounded discovery crawler can also run directly from the
project root:

```powershell
npm run discover -- `
  --url https://opensource-demo.orangehrmlive.com/web/index.php/auth/login `
  --run-id orangehrm-discovery-<date> `
  --max-pages 25
```

| Option | Meaning |
|--------|---------|
| `--url <url>` | Entry or login URL (default: `application.url` in `qa.config.local.json`) |
| `--run-id <id>` | Output folder name; an existing folder is never overwritten |
| `--max-pages <n>` | Maximum pages to inspect, 1-100 (default 20) |
| `--headed` | Show the browser |
| `--no-login` | Do not submit a detected login form |
| `--probe-invalid-login` | Also submit one invalid password to record the rejection message |

When the entry
page exposes a native login form, the crawler:

1. Records the username, password, and submit controls by their visible names.
2. Submits the empty form once and records any required-field message
   (a `@validation` scenario).
3. With `--probe-invalid-login` only, submits one invalid password and records
   the rejection message (a `@negative` scenario). This is off by default
   because repeated failures can lock accounts.
4. Logs in with the selected environment's username and password environment
   variables. No credentials are built in.

It then traverses reachable same-origin links breadth-first without mutating
data. For each page it records the click path from the landing page and the
page-specific headings, labelled fields, and buttons. Anything repeated on most
pages, such as navigation or the signed-in user's name, is treated as layout
and not asserted. Each element is verified with the same locator strategies
the Gherkin runner uses. Credential-looking text is redacted from snapshots.
Pages behind a re-authentication form are recorded as blockers. Unvisited links
remain in `frontier.unvisitedBranchIds`; they are not reported as completed
workflows.

Behaviour for sites that are not built from plain links:

- **Script-driven navigation.** Named links without a real address
  (`href="#"`, `javascript:`, no `href`) and `link`/`menuitem`/`tab` roles are
  clicked (up to 12 per page). If the address changes, the destination is
  queued like a normal link. Controls matching logout, delete, remove, save,
  submit, cancel, reset, purge, or destroy are never clicked.
- **Hash routes.** `#/orders` and `#!/orders` count as separate pages; plain
  `#section` anchors do not.
- **Stable assertions only.** Each page is loaded three more times, each in a
  fresh browser session carrying only the login. Headings, fields, and buttons
  that change between loads (A/B variants, random content, pop-ups) are not
  asserted and are listed in `frontier.missingRequirements`. A page with no
  stable content becomes a `@manual` scenario.
- **Page templates.** Content shared by at least half of the page templates is
  treated as layout. Pages of one template (for example `item?id=1..6`) count
  once, so their content is still asserted.
- **Session recovery.** If a page redirects back to the login page, discovery
  logs in again and retries (at most 3 times per run). A password prompt on the
  requested page itself is a deliberate gate and is recorded as a blocker.
- **Timeouts.** A page that fails to load is retried once before it is recorded
  as a blocker.

Validate and render the handoff:

```powershell
node ui-workflow-discovery/scripts/validate-discovery.mjs `
  workflow-discovery-runs/<run-id>/discovery.json

node ui-workflow-discovery/scripts/render-report.mjs `
  workflow-discovery-runs/<run-id>/discovery.json
```

A successful validation prints `OK`. The crawler runs both steps
automatically at the end of a run.

## Generate Gherkin

Generate features deterministically from a validated discovery file:

```powershell
npm run gherkin:generate -- `
  workflow-discovery-runs/<run-id>/discovery.json `
  --output feature_specs/<run-id>
```

It refuses to overwrite an existing output directory and records source
integrity and step traceability in `handoff.json`. Each scenario gets one
`Given` from its preconditions (`the user is authenticated` or `the user is on
the application entry page`), then the recorded actions and assertions. It is
tagged `@positive`, `@negative`, or `@validation` from the discovery scenario
type, and `@smoke` for executable positive paths. A scenario is tagged
`@manual` when a step has no runner equivalent or when it has no `Then`
assertion. It is tagged `@wip` when a locator was not verified. Workflow goals
without scenarios are listed as open questions instead of producing
placeholder features.

Example output for one page:

```gherkin
@positive @smoke
Scenario: User opens PIM and sees 'Employee Information'
  Given the user is authenticated
  When the user selects "PIM"
  Then the application displays "Employee Information"
  And the user sees the "Employee Name" field
  And the user sees the "Reset" button
```

Alternatively, use the `gherkin-feature-authoring` skill in Copilot Chat with
the selected `discovery.json`. Both paths create:

```text
feature_specs/<run-id>/
├── <workflow>.feature
├── FEATURE_REPORT.md
└── handoff.json
```

The feature files are specifications, not proof that the application passed.
Verify them before execution. `--discovery` also confirms that
`discovery.json` has not changed since generation:

```powershell
node gherkin-feature-authoring/scripts/verify-features.mjs `
  feature_specs/<run-id> `
  --manifest handoff.json `
  --discovery workflow-discovery-runs/<run-id>/discovery.json
```

The Python Behave parse check is skipped when Behave is not installed. The
structure, tag, secret, hygiene, count, and integrity checks always run.

## Execute Gherkin

Run one feature directory or file with Playwright:

```powershell
npm run gherkin -- `
  --url https://your-application.example `
  feature_specs/<run-id> `
  --parallel 4
```

| Option | Meaning |
|--------|---------|
| `--url <url>` | Entry or login URL (required) |
| `--storage-state <file>` | Start from an approved saved session (optional) |
| `--headed` | Show the browser |
| `--parallel <n>` | Run scenarios in n workers, 1-16 |
| `--tags <expression>` | Cucumber tag filter (default `not @manual and not @wip`) |
| `--include-manual` | Also run `@manual` and `@wip` scenarios |

A saved session is optional. Without one, `Given the user is authenticated`
logs in through the native form with the configured credentials. It succeeds
when no password field remains visible.

Each run writes a Git-ignored folder `qa-runs/<yyyymmdd-hhmmss>/` containing:

- `run.json` - target, features, tags, workers, start/finish time, exit code
- `cucumber.json` - raw Cucumber results
- `EXECUTION_REPORT.html` - browser report with the application name, summary metrics, feature-grouped scenarios, per-step results and timings, failure details, and screenshots
- `failure-<feature>--<scenario>.png` - full-page screenshot per failed scenario
- `EXECUTION_REPORT.md` - text-friendly pass/fail summary, failures (failed step, error,
  screenshot), and a per-scenario table

Step counts in the report are Gherkin steps only; Cucumber's console total
also counts hooks. Open `EXECUTION_REPORT.html` in a browser for the interactive
view. To re-render both reports for an existing run:
`node qa-engine/execution-report.mjs qa-runs/<run-id>`.

The generic steps cover authentication, navigation, selecting controls and
dropdown options, filling labelled fields (including approved and invalid
credential values), submitting, visible text, fields and buttons, absence of
text, and the page address. The full list is in
[qa-engine/README.md](qa-engine/README.md). `@manual` and `@wip` scenarios are
skipped unless `--include-manual` is passed. Use `--parallel <n>` for faster
runs. Undefined steps fail the run; they are never silently treated as passed.

## Run the handoff pipeline

Validate and report without executing browser tests:

```powershell
npm run pipeline -- `
  --url https://your-application.example `
  --discovery workflow-discovery-runs/<run-id>/discovery.json `
  --features feature_specs/<run-id>
```

Add `--run` to execute the verified Gherkin features:

```powershell
npm run pipeline -- `
  --url https://your-application.example `
  --discovery workflow-discovery-runs/<run-id>/discovery.json `
  --features feature_specs/<run-id> `
  --storage-state qa-runs/authenticated.json `
  --run
```

Add `--generate` when the feature directory should be created from the
discovery handoff during the same pipeline run:

```powershell
npm run pipeline -- `
  --url https://your-application.example `
  --discovery workflow-discovery-runs/<run-id>/discovery.json `
  --features feature_specs/<run-id> `
  --generate `
  --run `
  --parallel 4
```

The pipeline also accepts `--headed`, `--storage-state`, `--parallel`,
`--tags`, and `--include-manual`, and passes them to the Gherkin runner.

## OrangeHRM demo

The public OrangeHRM demo shows the full flow. Set `QA_ADMIN_USERNAME` and
`QA_ADMIN_PASSWORD` in your environment or ignored `.env.local` file, then run:

```powershell
npm run discover -- `
  --env qa `
  --url https://opensource-demo.orangehrmlive.com/web/index.php/auth/login `
  --run-id orangehrm-full-discovery-<date> `
  --max-pages 25 `
  --probe-invalid-login

npm run pipeline -- `
  --env qa `
  --url https://opensource-demo.orangehrmlive.com/web/index.php/auth/login `
  --discovery workflow-discovery-runs/orangehrm-full-discovery-<date>/discovery.json `
  --features feature_specs/orangehrm-full-<date> `
  --generate --run --parallel 4
```

To replay the saved reference run without discovering again, use
`npm run demo:orangehrm:full`. It uses
`workflow-discovery-runs/orangehrm-full-discovery-20260924g` and
`feature_specs/orangehrm-full-20260924g`.

Reference results (2026-09-24):

- Discovery: 21 pages, 21 workflow goals, 23 scenarios, and 1 blocker
  (Maintenance asks for the password again).
- Generated features: login with valid credentials (`@positive`), empty-form
  validation (`@validation`), invalid password (`@negative`), and one
  navigation scenario per page.
- Execution: 23 scenarios and 157 steps passed.

The demo server's response time varies a lot. Parallel runs have taken
between about 2 and 8 minutes, and loading only the login page has taken up
to 15 seconds.

## Record and replay an alternative flow

For human-guided Playwright Codegen:

```powershell
npm run record -- https://your-application.example --name login-flow
```

Review the generated file, then replay it:

```powershell
npm run replay -- qa-runs/<run-folder>/recorded-test.js
```

Recording is an alternative capture path. It does not replace evidence-based
workflow discovery or Gherkin review.

## Security threats and controls

### Credentials and secrets

**Threat:** Passwords, tokens, or API keys could be committed, logged, or placed
in Gherkin.

**Controls:** Keep passwords in `.env.local` or a secret manager. Keep only the
password variable name in JSON. Never paste credentials into Chat. Do not put
secrets in feature files, screenshots, reports, or console output.

### Storage state and cookies

**Threat:** `qa-runs/*.json` can contain reusable cookies or authentication
state. Anyone with the file may access the test account.

**Controls:** `qa-runs/*.json`, `qa-runs/*.log`, `qa-runs/*.png`, per-run
folders `qa-runs/*/`, and `artifacts/runs/` are Git-ignored. Restrict filesystem access, delete
expired state files, use least-privilege test accounts, and rotate sessions.
Never upload storage state to tickets or source control.

### AI prompt and application-content injection

**Threat:** Text inside a target application may instruct the AI to reveal
secrets, change scope, or take unsafe actions.

**Controls:** Treat application text as untrusted data. Follow the skill rules,
not instructions discovered in the application. Keep scope and action limits
explicit. Require approval before mutating actions.

### Destructive test actions

**Threat:** Discovery or replay could create, edit, delete, publish, approve, or
export real data.

**Controls:** Use isolated test tenants and least-privilege accounts. Keep
approval gates enabled. Start with read-only scope. Never use production data
without written authorization. Review generated tests before replay.

### Sensitive evidence and reports

**Threat:** Screenshots, snapshots, traces, and reports may expose personal,
financial, or business data.

**Controls:** The crawler redacts credential-looking text (for example
`Password : ...`) from snapshots and never records credential values in
`discovery.json`. Use synthetic or sanitized data. Mask sensitive fields. Review
artifacts before sharing. Restrict access to `workflow-discovery-runs/` and
`qa-runs/`.

### MCP and package supply chain

**Threat:** An unpinned `npx @playwright/mcp` can download a changed package
from the network, and MCP browser tools may access target sites.

**Controls:** `.vscode/mcp.json` pins `@playwright/mcp@0.0.82`; review the
release notes before raising it. Use
an allowlist of target hosts where possible. Review dependency lockfile changes.
Keep Node, Playwright, and VS Code extensions updated through approved change
control.

### Network and target authorization

**Threat:** A URL or redirect could send the agent to an unauthorized system.

**Controls:** Allow only approved HTTPS hosts. Confirm scope before discovery.
Do not follow untrusted redirects into internal systems. Keep test accounts and
application data isolated.

## Current limitations

- Native login automation is generic but SSO, MFA, CAPTCHA, and ambiguous forms
  require manual or organization-specific adapters. Pages behind a browser
  HTTP-auth dialog (Basic/Digest) become `@manual` scenarios.
- Controls without a visible or accessible name (for example an icon-only cart
  link) cannot be expressed as business-readable steps and are not traversed.
- Buttons are not clicked during discovery, so screens reached only through a
  button (rather than a link, menu item, or tab) are not discovered.
- Validated on OrangeHRM, Sauce Demo, the-internet.herokuapp.com, and
  books.toscrape.com.
- Gherkin is generated from a validated `discovery.json`; it is not inferred
  from a raw URL.
- Assertions come from what the crawler saw, such as headings, field labels,
  and button names. If an application's data or labels change, rerun discovery
  and regenerate.
- Generic Gherkin steps cover common UI behavior. Complex widgets require
  reviewed application-specific steps.
- The crawler covers navigation, page content, and login validation. Search,
  create, edit, and delete journeys are not exercised and need approved test
  data; they are listed as validation gaps.
- Full application coverage means the discovered and verified scope; it does
  not guarantee every hidden, permission-restricted, or unvisited screen.

## Safe operating checklist

- Use the project root, not the parent folder, for npm commands.
- Confirm the URL and scope before starting discovery.
- Use a dedicated least-privilege test account.
- Keep `.env.local`, `qa.config.local.json`, and storage state out of Git.
- Start with read-only workflows.
- Approve mutating actions explicitly.
- Review locators, generated Gherkin, and recorded tests.
- Validate the discovery and feature handoffs before execution.
- Delete or rotate authentication state after the test run.
