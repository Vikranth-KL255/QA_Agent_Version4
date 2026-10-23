# Universal QA Engine

This is the alternative execution path for the existing Version 1 skills.
The skills remain responsible for discovery and Gherkin authoring; this engine
adds browser record/playback without hard-coding an application URL.

## Record a workflow

From the `QA_Agent_Version4` directory:

```bash
npm run record -- https://your-application.example --name login-flow
```

Playwright opens a browser. Perform the workflow manually, then close the
browser. The generated Playwright test is saved below `qa-runs/`.

Review the generated test before replaying it:

```bash
npm run replay -- qa-runs/<run-directory>/recorded-test.js
```

## Run Gherkin features

Gherkin execution uses Cucumber.js and Playwright. Pass the application URL at
runtime and point to one feature file or a feature directory:

```bash
npm run gherkin -- --url https://your-application.example feature_specs/<run>
```

## Select an environment

The Playwright smoke command accepts `qa`, `staging`, or `production` and
defaults to QA:

```bash
npm run test -- --env qa
npm run test -- --env staging
npm run test -- --env production
```

It opens the selected base URL and checks that the HTTP response succeeds; it
does not submit a login form. QA URL/credential references may be overridden
in the ignored root `qa.config.local.json` under `environment`. Staging and
production use `project-config/environments.json`, copied from
`project-config/environments.example.json`. The template URLs are non-routable
`.example.invalid` placeholders.

Provide credentials only through the selected environment's variables:
`QA_ADMIN_USERNAME` / `QA_ADMIN_PASSWORD`,
`STAGING_ADMIN_USERNAME` / `STAGING_ADMIN_PASSWORD`, or
`PROD_ADMIN_USERNAME` / `PROD_ADMIN_PASSWORD`. Gherkin and pipeline runs also
accept `--env`; `--url` overrides the selected base URL. Reports include
environment and credential variable names, never resolved secret values.

The GitHub Actions workflow currently uses the legacy `QA_USERNAME` /
`QA_PASSWORD` mapping. Update its command and secret mapping before using the
new environment-specific variables for CI staging or production runs.

Choose a controlled self-healing mode for a run:

```bash
npm run gherkin -- --url https://your-application.example feature_specs/<run> --self-healing-mode safe-auto
```

Supported modes are:

| Mode | Behavior |
| --- | --- |
| `off` | Use the framework's existing fixed locator strategies; do not run repair discovery or create healing decisions. |
| `observe` | Inspect and score replacements, save evidence and a proposal, then fail without using the replacement. |
| `safe-auto` | Use only a unique, visible, enabled, intent-matching candidate above the confidence threshold, and only for non-destructive actions. |
| `approval-required` | Save a proposal and fail with its path; a human must review before changing the test. |

The older `--self-heal` option is an alias for `--self-healing-mode safe-auto`.
The ordered candidate strategies are exact accessible role/name, label,
placeholder, exact text, test ID, approved alternatives, and finally an
optional MCP provider. Ambiguous or low-confidence candidates are not used.
Application errors, recent XHR/fetch failures, and authentication errors
suppress repair. Assertions, authentication helpers, and navigation are not
healed. Destructive controls such as submit, delete, create, update, payments,
permission changes, and password/OTP fields are never auto-healed. A repaired
locator is used for the planned action once; there is no repeated action
retry. The original deterministic assertion still decides whether the
scenario passes.

Confidence is a weighted score out of 1.0: role match 0.20, an exact business
intent match 0.35 (accessible name, label, placeholder, visible text, or
test ID), corroborating exact intent evidence up to 0.20, DOM context 0.05,
visibility 0.10, and uniqueness 0.10. Corroborating evidence contributes
0.05 per additional exact intent signal. Unavailable context or role evidence
contributes half of that factor's weight. The report lists the matched factors
for each candidate; adjust the threshold only after reviewing those factors
and representative run artifacts.

Each decision is stored under `qa-runs/<run-id>/self-healing/` as a JSON
proposal with candidate scores, sanitized DOM context, screenshot, and a
Playwright trace when trace capture is safe and available. The HTML report
contains a **Self-Healing Decision** section; Markdown and JSON artifacts are
also retained. Credentials, form values, common email/phone/OTP patterns, and
configured usernames are masked or omitted from evidence. Add
`data-sensitive`, `data-private`, or a `sensitive` class to application elements
that need additional screenshot protection. Put app-specific CSS selectors
(for example, `[".employee-name", "[data-testid='account-number']"]`) in
`selfHealing.redactSelectors` to mask their screenshot content and omit it from
the DOM snapshot.

Configure defaults in `project-config/qa.config.json`:

```json
"selfHealing": {
  "mode": "off",
  "minConfidence": 0.72,
  "provider": "",
  "redactSelectors": []
}
```

Override the mode or threshold per run with `--self-healing-mode` and
`--self-healing-min-confidence 0.8`. The pipeline accepts the same options.
The optional provider path is an ES module exporting
`async discoverLocator({ expected, kind, step, url, title, domSnapshotPath })`.
It is called only after built-in strategies fail; it receives sanitized
diagnostics and must return locator descriptors such as
`{ type: "role", role: "button", name: "Search" }`. The repository does not add
an MCP SDK because the browser MCP server is provided by the host environment;
the provider module is the explicit integration boundary.

Review a proposal in `self-healing/<decision-id>.json`, compare the candidate
and evidence to the unchanged scenario intent, then update the appropriate
page object or approved locator strategy manually. Never change the assertion
to accommodate a repair. A passing scenario is still determined by the
original Gherkin assertions. The example Page Object Model and scenario are in
`examples/search-page.mjs` and `examples/self-healing.feature`.

For an authenticated workflow, provide an approved Playwright storage state:

```bash
npm run gherkin -- --url https://your-application.example feature_specs/<run> --storage-state path/to/state.json
```

Scenarios tagged `@manual` or `@wip` are skipped by default. Use
`--include-manual` to run them, `--tags "<expression>"` for a custom Cucumber
tag filter, and `--parallel <n>` to run scenarios in parallel workers.

The runner defines these business-level steps (see `gherkin-steps.mjs`). The
feature generator only emits these phrases, and a unit test enforces that:

| Keyword | Step |
|---------|------|
| Given | `the user is authenticated` |
| Given | `the user is on the application entry page` |
| Given | `the user is on the "<route or URL>" page` |
| When | `the user selects "<button, link, tab, or menu item>"` |
| When | `the user selects "<option>" from "<field>"` |
| When | `the user enters "<value>" in the "<field>" field` |
| When | `the user enters the approved username in the "<field>" field` |
| When | `the user enters the approved test value in the "<field>" field` |
| When | `the user enters an invalid test value in the "<field>" field` |
| When | `the user clears the "<field>" field` |
| When | `the user submits the "<button>"` |
| When | `the user waits until "<text>" is displayed` |
| Then | `the user sees "<text>"` / `the application displays "<text>"` |
| Then | `the user sees the "<field>" field` / `the user sees the "<button>" button` |
| Then | `the user does not see "<text>"` |
| Then | `the page address contains "<fragment>"` |

Fields are found by label, placeholder, accessible name, or the nearest
preceding `<label>`. Discovery verifies elements with the same strategies
(`locators.mjs`), so generated steps resolve the same controls at run time.
Undefined steps fail the run instead of being reported as passed. Generated
features still require review before execution.

`the user is authenticated` is application-neutral. It opens the selected
environment's base URL and, if a native login form is present, logs in with
the username and password loaded from that environment's variable references.
For QA those default references are `QA_ADMIN_USERNAME` and
`QA_ADMIN_PASSWORD`. It succeeds when no password field remains visible. No
credential values are stored in JSON configuration.

## Automatic authentication

For a native login form, copy `qa.config.example.json` to
`qa.config.local.json`, edit the application details, and keep the password in
the ignored `.env.local` file:

```powershell
Copy-Item qa.config.example.json qa.config.local.json
Set-Content .env.local "QA_ADMIN_USERNAME=approved-user`nQA_ADMIN_PASSWORD=approved-password"
npm run auth -- --config qa.config.local.json --storage-state qa-runs/active-auth.json
```

The password is never printed or stored in JSON. The generic login adapter
detects common username, email, password, and sign-in controls without
hard-coded application selectors. SSO, MFA, CAPTCHA, rejected credentials, or
an ambiguous login form stop the run and require manual authentication. Use the
resulting storage state with `npm run gherkin` or `npm run pipeline` only when
the session is approved for that application.

To share the approved session with MCP, save it as
`qa-runs/active-auth.json`, reload VS Code, and select the
`playwright-authenticated` server. The plain `playwright` server remains
unauthenticated and is preferred for public discovery.

## Validate and execute a complete handoff

After the discovery and Gherkin skills have produced their artifacts, run:

```bash
npm run pipeline -- --url https://your-application.example \
   --discovery workflow-discovery-runs/<run>/discovery.json \
   --features feature_specs/<run>
```

Add `--run` to execute the verified features. Without `--run`, the command
only validates the discovery bundle, renders the workflow report, and verifies
the Gherkin handoff.

Add `--generate` when the feature directory does not exist and should be
created automatically from `discovery.json`:

```powershell
npm run pipeline -- `
   --url https://your-application.example `
   --discovery workflow-discovery-runs/<run>/discovery.json `
   --features feature_specs/<run> `
   --generate `
   --run
```

The URL is supplied only when a run starts. No application credentials,
cookies, storage state, or tokens are persisted by this engine.

## Relationship to the existing skills

1. `ui-workflow-discovery` uses Playwright MCP to inspect workflows and write a
   validated discovery handoff.
2. `gherkin-feature-authoring` converts that handoff into Gherkin specs.
3. `qa-engine` records or replays an executable Playwright test when a human
   needs to capture a flow directly.

Recording is not a replacement for discovery: generated selectors and actions
must be reviewed, and approval-required actions should be handled according to
the discovery skill's rules.

## Playwright MCP in VS Code

The repository includes `.vscode/mcp.json` for the Playwright MCP server. After
reloading VS Code, select the Playwright MCP tools from the agent tool list for
interactive discovery. The MCP server and this CLI share Playwright, but serve
different purposes:

- MCP is for agent-guided navigation, snapshots, screenshots, and verified
   workflow discovery.
- `npm run record` is for human-guided record-and-playback capture.
- `npm run replay` is for executing a reviewed recording.

The first MCP use may download the server package through `npx`; internet access
is required. Browser binaries still need to be installed once with:

```bash
npx playwright install
```