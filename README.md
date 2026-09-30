# QA Agent

Browser QA pipeline: discover workflows on a web application, turn them into
Gherkin specifications, and execute them with Playwright and Cucumber. See
[FRAMEWORK-GUIDE.md](FRAMEWORK-GUIDE.md) for setup, commands, and security
controls.

## Folders

- `ui-workflow-discovery/` - discovery crawler, schema, validator, and report renderer
- `gherkin-feature-authoring/` - feature generator and verifier
- `qa-engine/` - Gherkin runner, step definitions, login helper, pipeline, record/replay
- `workflow-discovery-runs/<run>/` - discovery output (`discovery.json`, report, evidence)
- `feature_specs/<run>/` - generated `.feature` files and `handoff.json`
- `qa-runs/` - local sessions, logs, and per-run folders with `EXECUTION_REPORT.md` and failure screenshots (Git-ignored)

## Quick start

```powershell
npm install
npx playwright install
npm test

npm run discover -- --url <login-or-entry-url> --run-id <run>
npm run pipeline -- --url <login-or-entry-url> `
  --discovery workflow-discovery-runs/<run>/discovery.json `
  --features feature_specs/<run> --generate --run --parallel 4
```

OrangeHRM demo: `npm run demo:orangehrm:full`.
