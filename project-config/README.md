# Project Configuration

Per-project customization for the QA framework. All values are optional and override defaults.

## Structure

```
project-config/
├── qa.config.json          # Application URL, credentials, discovery/execution settings
├── environments.example.json # Non-routable environment matrix template
├── environments.json      # Local staging/production URLs (git-ignored)
├── ci-schedule.json        # When and how CI/CD runs
├── strategies/
│   ├── login.mjs           # Custom login logic (SSO, TOTP, unusual forms)
│   ├── locators.mjs        # Site-specific selector overrides
│   └── steps.mjs           # Custom Gherkin steps
├── hooks/
│   ├── pre-discovery.mjs   # Before crawl (set language, warm cache)
│   ├── post-discovery.mjs  # After crawl (filter pages, translate labels)
│   └── post-generation.mjs # After feature gen (approve scenarios)
├── data/
│   ├── test-credentials.json
│   ├── test-records.json   # Search/edit/delete seeds
│   └── selectors.json      # Approved control names
└── examples/
    ├── orangehrm.config.json
    └── ...
```

## Quick Start

1. If you are switching from another app, clear old generated data:
   ```bash
   npm run reset
   ```

2. Copy `qa.config.json` and customize:
   ```json
   {
     "application": {
       "url": "https://yourapp.com/login",
       "name": "Your App"
     },
     "authentication": {
       "usernameEnv": "QA_ADMIN_USERNAME",
       "passwordEnv": "QA_ADMIN_PASSWORD"
     }
   }
   ```

3. Set environment variables:
   ```bash
   export QA_ADMIN_USERNAME=testuser
   export QA_ADMIN_PASSWORD=testpass
   ```

4. Run framework:
   ```bash
   npm run pipeline -- --url https://yourapp.com/login \
     --discovery workflow-discovery-runs/<run-id>/discovery.json \
     --features feature_specs/<run-id> \
     --generate --run --parallel 4
   ```

## Configuration Reference

### Environment selection

`npm run test -- --env qa|staging|production` runs the environment smoke
check. QA is the default. The optional `environment` object in the ignored
root `qa.config.local.json` overrides the QA URL and credential variable
references. Staging and production are configured in the ignored
`project-config/environments.json`, copied from `environments.example.json`.
The template uses non-routable `.example.invalid` URLs; replace them only with
authorized environment URLs.

Credentials are supplied through environment variables, not config values:

| Environment | Username variable | Password variable |
| --- | --- | --- |
| QA | `QA_ADMIN_USERNAME` | `QA_ADMIN_PASSWORD` |
| Staging | `STAGING_ADMIN_USERNAME` | `STAGING_ADMIN_PASSWORD` |
| Production | `PROD_ADMIN_USERNAME` | `PROD_ADMIN_PASSWORD` |

Reports include the selected environment, sanitized base URL, and variable
names only. Never put passwords or tokens into either JSON config file.

### qa.config.json

| Field | Type | Required | Default | Notes |
|-------|------|----------|---------|-------|
| `application.url` | string | Yes | — | Entry/login URL |
| `application.name` | string | No | "App" | Display name |
| `application.locale` | string | No | "en-US" | Browser locale |
| `authentication.strategy` | string | No | "native" | login method |
| `discovery.maxPages` | number | No | 25 | Pages to visit |
| `discovery.probeInvalidLogin` | bool | No | false | Test rejection message |
| `execution.parallel` | number | No | 4 | Worker threads (1-16) |
| `execution.timeout` | number | No | 120000 | Step timeout (ms) |
| `selfHealing.mode` | string | No | `off` | `off`, `observe`, `safe-auto`, or `approval-required` |
| `selfHealing.minConfidence` | number | No | `0.72` | Minimum candidate confidence for automatic repair (0-1) |
| `selfHealing.provider` | string | No | empty | Optional ES module for final MCP-assisted candidate discovery |
| `selfHealing.redactSelectors` | array | No | `[]` | CSS selectors for sensitive UI content to mask in screenshots and omit from DOM snapshots |
| `testData.searchKeywords` | array | No | [] | Keywords for search tests |
| `testData.recordIds` | array | No | [] | IDs for edit/delete tests |

Self-healing defaults to `off`. `observe` records candidate repairs without using
them; `safe-auto` may apply only a unique, visible, enabled, high-confidence
candidate for a non-destructive action; and `approval-required` records a
recommendation without applying it. The confidence threshold can also be
overridden for a run with `--self-healing-min-confidence`. The optional provider
is called only after built-in locator strategies fail and its suggestions are
validated by the same safety checks. Source locators and Gherkin files are never
rewritten. Review proposals and evidence in `qa-runs/<run-id>/self-healing/` and
the HTML report's **Self-Healing Decision** section. See
[`../qa-engine/README.md`](../qa-engine/README.md) for the scoring model,
limitations, and repair-review workflow.

### ci-schedule.json

| Field | Type | Notes |
|-------|------|-------|
| `triggers` | array | `on_pr`, `on_schedule_daily`, `manual` |
| `schedule.daily` | cron | Cron expression for daily runs |
| `filters.branches` | array | Run only on these branches |
| `filters.prLabels` | array | Run only on PRs with these labels |
| `notifications.postToPR` | bool | Comment results on PR |

## Customization: strategies/

For unusual apps, override default behavior:

```javascript
// strategies/login.mjs
export async function customLogin(page, credentials) {
  // Custom SSO, TOTP, MFA logic here
  await page.click('[data-testid="sso-button"]');
  // ... 
}
```

For icon-only buttons without labels:

```javascript
// strategies/locators.mjs
export function customLocators(page, name) {
  if (name === "menu") {
    return [page.locator('[aria-label="Main menu"]')];
  }
  return null; // Fall back to default
}
```

For app-specific steps (drag-drop, file upload):

```javascript
// strategies/steps.mjs
export const customSteps = {
  "user drags {string} to {string}": async (source, target) => {
    // drag logic
  }
};
```

## Customization: hooks/

Run before/after discovery or generation:

```javascript
// hooks/pre-discovery.mjs
export async function preDiscovery(page, config) {
  // Set language cookie before crawl
  await page.context().addCookies([
    { name: 'lang', value: 'en', url: config.application.url }
  ]);
}
```

```javascript
// hooks/post-discovery.mjs
export async function postDiscovery(discoveryJson) {
  // Filter out test pages, translate labels, etc.
  return discoveryJson;
}
```

## Git ignore

Add to `.gitignore`:

```
project-config/qa.config.local.json
project-config/data/test-credentials.json
.env.local
```
