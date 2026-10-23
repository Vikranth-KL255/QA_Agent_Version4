# QA Agent

Browser QA pipeline: discover workflows on a web application, turn them into
Gherkin specifications, and execute them with Playwright and Cucumber. See
[FRAMEWORK-GUIDE.md](FRAMEWORK-GUIDE.md) for setup, commands, and security
controls.

## Folders

- `ui-workflow-discovery/` - discovery crawler, schema, validator, and report renderer
- `gherkin-feature-authoring/` - feature generator and verifier
- `qa-engine/` - Gherkin runner, step definitions, login helper, pipeline, record/replay
- `project-config/` - per-project configuration, customization hooks, example configs
- `.github/workflows/` - GitHub Actions CI/CD automation
- `.github/skills/taste/SKILL.md` - Copilot design guidance for user-facing UI and HTML reports
- `workflow-discovery-runs/<run>/` - discovery output (`discovery.json`, report, evidence)
- `feature_specs/<run>/` - generated `.feature` files and `handoff.json`
- `qa-runs/` - local sessions, logs, and per-run folders with `EXECUTION_REPORT.html`, `EXECUTION_REPORT.md`, and failure screenshots (Git-ignored)

## Quick start (manual)

```powershell
npm install
npx playwright install
npm run test:unit

# Reset old project data before switching to a new application
npm run reset

npm run discover -- --url <login-or-entry-url> --run-id <run>
npm run pipeline -- --url <login-or-entry-url> `
  --discovery workflow-discovery-runs/<run>/discovery.json `
  --features feature_specs/<run> --generate --run --parallel 4
```

OrangeHRM demo: `npm run demo:orangehrm:full`.

### Environment-aware smoke check

The environment smoke command opens the selected base URL and verifies a
successful HTTP response. It validates the selected environment's credential
variables before launching the browser, but does not submit a login form.
Configure the QA URL in ignored `qa.config.local.json` under its `environment`
object. Configure staging and production URLs in the ignored
`project-config/environments.json` file, copied from the example. Keep
credentials in environment variables or CI secrets.

```powershell
Copy-Item project-config\environments.example.json project-config\environments.json
# Edit qa.config.local.json to set the QA URL and its credential references.
# Edit project-config\environments.json to set staging and production URLs.
$env:QA_ADMIN_USERNAME = "<qa username>"
$env:QA_ADMIN_PASSWORD = "<qa password>"
$env:STAGING_ADMIN_USERNAME = "<staging username>"
$env:STAGING_ADMIN_PASSWORD = "<staging password>"
$env:PROD_ADMIN_USERNAME = "<production username>"
$env:PROD_ADMIN_PASSWORD = "<production password>"

npm run test -- --env qa
npm run test -- --env staging
npm run test -- --env production
```

Set the matching pair before each run:

- QA: `QA_ADMIN_USERNAME`, `QA_ADMIN_PASSWORD`
- Staging: `STAGING_ADMIN_USERNAME`, `STAGING_ADMIN_PASSWORD`
- Production: `PROD_ADMIN_USERNAME`, `PROD_ADMIN_PASSWORD`

The environment defaults to `qa`. For `staging` and `production`, define the
selected environment in `project-config/environments.json`. `--url <url>` can
override the selected base URL while retaining its credential references. For example:
`npm run test -- --env qa --url http://127.0.0.1:8080`. The smoke report is
written to `qa-runs/<run-id>/SMOKE_REPORT.md`; environment-aware Gherkin runs
also include the selected environment, sanitized URL, and credential variable
names in their Markdown and HTML execution reports. Resolved credentials,
URL query parameters, and URL fragments are not recorded.

The Gherkin runner and pipeline also accept `--env <name>`, for example
`npm run gherkin -- --env staging <feature-path>` or
`npm run pipeline -- --env production --discovery <discovery.json> --features <feature-dir> --run`.

Controlled locator self-healing is available through `--self-healing-mode`
(`off`, `observe`, `safe-auto`, or `approval-required`). The compatibility
shortcut `--self-heal` selects `safe-auto`. Only action-step locator-resolution
failures are considered; unchanged assertions still determine the test result.
Repairs are recorded as reviewable JSON and shown in the report, never written
back to feature files or source code. See [FRAMEWORK-GUIDE.md](FRAMEWORK-GUIDE.md)
for configuration, safety limits, and review instructions.

Each test run creates a browser-ready `EXECUTION_REPORT.html` and a Markdown
`EXECUTION_REPORT.md` in `qa-runs/<run-id>/`. Open the HTML file in a browser to
see the configured application name, run outcome, execution timing, feature
coverage, scenario and step results, Self-Healing Decision details (when enabled), and
failure screenshots. The browser
report supports search, status/feature/tag filters, sorting, page-size
selection, failure-first review, expandable scenario details, and pagination.
Use **Print complete report** to include all scenarios, not only the current
page.

### Reuse the framework for a new project

The framework itself stays the same. For a new app, update the configuration and clear generated outputs:

```powershell
npm run reset
npm run setup
# or edit project-config/qa.config.json manually
```

`npm run reset` removes generated discovery results, feature specs, local run folders, and local app-specific files while keeping the reusable QA framework code intact.
Repository-level agent skills under `.github/skills/` are not reset.

## Quick start (with CI/CD automation)

For automatic discovery → generation → execution on PR/schedule:

```powershell
# 1. Initialize project config
npm run setup

# 2. Customize project-config/qa.config.json with your app URL

# 3. Push to GitHub
git push

# 4. GitHub Actions runs automatically:
#    - On PR to main/develop
#    - Daily 2am UTC
#    - On manual trigger
#
# Results: saved locally + commented on PR
```

See [project-config/README.md](project-config/README.md) for configuration details.
