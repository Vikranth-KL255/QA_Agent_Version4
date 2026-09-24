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

`the user is authenticated` is application-neutral. It opens the entry URL and,
if a native login form is present, logs in with the username from
`QA_USERNAME` (or `authentication.username` in `qa.config.local.json`) and the
password from `QA_PASSWORD` (or the variable named by `passwordEnv`). It
succeeds when no password field remains visible. No credentials are built in.

## Automatic authentication

For a native login form, copy `qa.config.example.json` to
`qa.config.local.json`, edit the application details, and keep the password in
the ignored `.env.local` file:

```powershell
Copy-Item qa.config.example.json qa.config.local.json
Set-Content .env.local 'QA_PASSWORD=approved-password'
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