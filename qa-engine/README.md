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

The runner includes business-level step definitions for authentication,
navigation, selecting controls, entering field values, and visible text
assertions. Unsupported or approval-required steps fail explicitly instead of
being reported as passed. Generated features still require review before
execution.

## Automatic authentication

For a native login form, copy `qa.config.example.json` to
`qa.config.local.json`, edit the application details, and keep the password in
the ignored `.env.local` file:

```powershell
Copy-Item qa.config.example.json qa.config.local.json
Set-Content .env.local 'QA_PASSWORD=approved-password'
npm run auth -- --config qa.config.local.json --storage-state qa-runs/authenticated.json
```

The password is never printed or stored in JSON. The generic login adapter
detects common username, email, password, and sign-in controls without
hard-coded application selectors. SSO, MFA, CAPTCHA, rejected credentials, or
an ambiguous login form stop the run and require manual authentication. Use the
resulting storage state with `npm run gherkin` or `npm run pipeline` only when
the session is approved for that application.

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