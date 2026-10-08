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
npm test

# Reset old project data before switching to a new application
npm run reset

npm run discover -- --url <login-or-entry-url> --run-id <run>
npm run pipeline -- --url <login-or-entry-url> `
  --discovery workflow-discovery-runs/<run>/discovery.json `
  --features feature_specs/<run> --generate --run --parallel 4
```

OrangeHRM demo: `npm run demo:orangehrm:full`.

Each test run creates a browser-ready `EXECUTION_REPORT.html` and a Markdown
`EXECUTION_REPORT.md` in `qa-runs/<run-id>/`. Open the HTML file in a browser to
see the configured application name, run outcome, execution timing, feature
coverage, scenario and step results, and failure screenshots. The browser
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
