# Universal QA Agent Framework Guide

This project provides a reusable browser QA workflow for web applications. It
uses Playwright MCP for AI-guided discovery, Gherkin for business-readable test
specifications, and Playwright/Cucumber for execution.

## Architecture

```text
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
flow.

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

Check the local commands:

```powershell
npm run qa -- help
npm run auth -- --help
npm run gherkin -- --help
npm run pipeline -- --help
```

## Configure an application

Copy the safe template and edit only the local file:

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
    "type": "native",
    "username": "approved-test-user",
    "passwordEnv": "QA_PASSWORD"
  }
}
```

`qa.config.local.json` is ignored by Git. Store the password in the ignored
`.env.local` file, never in JSON:

```powershell
Set-Content .env.local 'QA_PASSWORD=approved-password'
```

For company environments, replace `.env.local` with a secret manager or CI/CD
secret. Do not send credentials in Chat.

## Authenticate

For a native username/password form:

```powershell
npm run auth -- `
  --config qa.config.local.json `
  --storage-state qa-runs/authenticated.json
```

The generic adapter detects common username, email, password, and sign-in
controls. It verifies that the login form disappears after submission. SSO,
MFA, CAPTCHA, rejected credentials, or an ambiguous form stop the run and
require a manual or organization-approved authentication flow.

The saved storage state may contain cookies and tokens. Use it only for the
approved application and never commit it.

## Discover workflows with AI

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

Validate and render the handoff:

```powershell
node ui-workflow-discovery/scripts/validate-discovery.mjs `
  workflow-discovery-runs/<run-id>/discovery.json

node ui-workflow-discovery/scripts/render-report.mjs `
  workflow-discovery-runs/<run-id>/discovery.json
```

A successful validation prints `OK`.

## Generate Gherkin

After discovery validation, use the `gherkin-feature-authoring` skill with the
selected `discovery.json`. It creates:

```text
feature_specs/<run-id>/
├── <workflow>.feature
├── FEATURE_REPORT.md
└── handoff.json
```

The feature files are specifications, not proof that the application passed.
Verify them before execution:

```powershell
node gherkin-feature-authoring/scripts/verify-features.mjs `
  feature_specs/<run-id> `
  --manifest handoff.json
```

## Execute Gherkin

Run one feature directory with Playwright:

```powershell
npm run gherkin -- `
  --url https://your-application.example `
  feature_specs/<run-id> `
  --storage-state qa-runs/authenticated.json `
  --headed
```

The current generic steps support navigation, selecting controls, filling
labeled fields, authentication preconditions, and visible-text assertions.
Unsupported or approval-required steps must be implemented and reviewed; they
must not be silently treated as passed.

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

**Controls:** The files are Git-ignored. Restrict filesystem access, delete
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

**Controls:** Use synthetic or sanitized data. Mask sensitive fields. Review
artifacts before sharing. Restrict access to `workflow-discovery-runs/` and
`qa-runs/`.

### MCP and package supply chain

**Threat:** `npx @playwright/mcp@latest` can download a changed package from the
network, and MCP browser tools may access target sites.

**Controls:** Pin and review the MCP version for controlled environments. Use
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
  require manual or organization-specific adapters.
- Gherkin generation is performed by the authoring skill after discovery; it is
  not silently inferred from a raw URL.
- Generic Gherkin steps cover common UI behavior. Complex widgets require
  reviewed application-specific steps.
- Full application coverage means the discovered and verified scope; it does
  not guarantee every hidden, permission-restricted, or unvisited screen.
- The current MCP configuration uses `@latest`; pin the version before using
  this framework in CI or production.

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
