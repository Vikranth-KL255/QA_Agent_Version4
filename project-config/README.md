# Project Configuration

Per-project customization for the QA framework. All values are optional and override defaults.

## Structure

```
project-config/
├── qa.config.json          # Application URL, credentials, discovery/execution settings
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
       "usernameEnv": "QA_USERNAME",
       "passwordEnv": "QA_PASSWORD"
     }
   }
   ```

3. Set environment variables:
   ```bash
   export QA_USERNAME=testuser
   export QA_PASSWORD=testpass
   ```

4. Run framework:
   ```bash
   npm run pipeline -- --url https://yourapp.com/login \
     --discovery workflow-discovery-runs/<run-id>/discovery.json \
     --features feature_specs/<run-id> \
     --generate --run --parallel 4
   ```

## Configuration Reference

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
| `testData.searchKeywords` | array | No | [] | Keywords for search tests |
| `testData.recordIds` | array | No | [] | IDs for edit/delete tests |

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
