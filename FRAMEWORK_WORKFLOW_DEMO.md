# QA Automation Framework - Complete Workflow Demo

## Overview

This document explains the complete workflow of the QA automation framework using **OrangeHRM** as a real-world example. The framework automatically discovers workflows on any website, generates test specifications, and executes tests without manual intervention.

---

## Framework Architecture

```mermaid
flowchart TB
  APP["Application Under Test<br/>Web UI + user workflows"]
  CONFIG["1. PROJECT SETUP<br/>Environment selection<br/>QA local override + staging / production matrix"]
  DISCOVERY["2. WORKFLOW DISCOVERY<br/>Browser automation + authentication<br/>Page crawl + UI evidence"]
  DISCOVERY_DATA["Discovery artifacts<br/>discovery.json + workflow report<br/>Screenshots + snapshots"]
  AUTHORING["3. FEATURE AUTHORING<br/>Discovery-to-Gherkin generator<br/>Scenario + step mapping"]
  FEATURES["Generated test assets<br/>.feature files + handoff metadata"]
  ENGINE["4. QA ENGINE<br/>Cucumber scenario runner<br/>Controlled locator recovery (opt-in)"]
  BROWSER["Playwright browser<br/>Actions + assertions"]
  RESULTS["5. EXECUTION REPORTS<br/>Cucumber JSON + run metadata<br/>HTML + Markdown reports + repair proposals + evidence"]
  CI["GitHub Actions<br/>Pull request + schedule + manual run"]

  CONFIG --> DISCOVERY --> DISCOVERY_DATA --> AUTHORING --> FEATURES --> ENGINE --> BROWSER --> RESULTS
  APP --> DISCOVERY
  APP --> BROWSER
  CI -. starts jobs .-> DISCOVERY
  CI -. starts jobs .-> ENGINE
  RESULTS -. report artifacts .-> CI

  classDef app fill:#fff1e6,stroke:#d97732,color:#4a2a17,stroke-width:2px
  classDef setup fill:#eaf2ff,stroke:#4776b8,color:#18324f,stroke-width:2px
  classDef discover fill:#e5f6f2,stroke:#25877a,color:#123d38,stroke-width:2px
  classDef artifact fill:#f4f7f6,stroke:#84968f,color:#263b35,stroke-width:1.5px
  classDef generate fill:#edf6e8,stroke:#62923f,color:#2a431e,stroke-width:2px
  classDef execute fill:#f0edff,stroke:#7161a8,color:#30294d,stroke-width:2px
  classDef report fill:#fff7dc,stroke:#c39828,color:#4d3b0d,stroke-width:2px
  classDef ci fill:#f1f3f5,stroke:#697586,color:#263241,stroke-width:2px

  class APP app
  class CONFIG setup
  class DISCOVERY discover
  class DISCOVERY_DATA artifact
  class AUTHORING generate
  class FEATURES artifact
  class ENGINE execute
  class BROWSER execute
  class RESULTS report
  class CI ci
```

### Demo summary
- Setup Layer: config + app URL + credentials
- Environment Layer: choose qa (default), staging, or production; secrets resolve from named environment variables
- Discovery Layer: crawl workflows and generate discovery data
- Feature Generation Layer: convert discovery into Gherkin specs
- Execution Layer: run Playwright/Cucumber tests
- Reporting Layer: save evidence, screenshots, and execution reports

---

## STEP 1: DISCOVERY

### What Happens?

The framework crawls your website, identifies all reachable pages, logs in automatically, and maps out the application structure.

### For OrangeHRM Example:

**Input:**
- URL: `https://opensource-demo.orangehrmlive.com/web/index.php/auth/login`
- Credentials: Admin / Admin password (from environment variables)
- Max Pages: 25

**Process:**
1. Opens login page
2. Fills username & password fields
3. Submits login form
4. Lands on Dashboard
5. Clicks navigation links (Admin, PIM, Leave, Time, Recruitment, My Info, Performance, Directory, Claim, Buzz)
6. For each link, opens the page and captures its structure
7. Reloads each page 3 times (in fresh browser contexts) to detect random content
8. Records stable vs unstable content
9. Identifies shared UI elements (chrome)

**Output Files:**
```
workflow-discovery-runs/orangehrm-full-discovery-20260924g/
├── discovery.json          (Complete page inventory)
├── WORKFLOW_REPORT.md      (Human-readable report)
├── screenshots/            (Page evidence)
└── snapshots/              (Text content of pages)
```

### Discovery JSON Structure (Key Information):

```json
{
  "pages": [
    {
      "id": "page-web-index-php-dashboard-index",
      "name": "Dashboard",
      "route": "/web/index.php/dashboard/index",
      "scenarioIds": [
        "scn-web-index-php-dashboard-index-open",
        "scn-web-index-php-auth-login-valid"
      ]
    }
    // ... 22 more pages
  ],
  "states": [
    {
      "id": "state-web-index-php-dashboard-index",
      "pageId": "page-web-index-php-dashboard-index",
      "name": "Dashboard loaded"
    }
    // ... more states
  ]
}
```

### Key Discoveries for OrangeHRM:

| Page | Route | Type | Interaction |
|------|-------|------|-------------|
| Login | `/auth/login` | Entry | Form submission |
| Dashboard | `/dashboard/index` | Hub | Navigation links |
| Admin | `/admin/viewSystemUsers` | Read-only | Form fields |
| PIM | `/pim/viewEmployeeList` | Read-only | Search filters |
| Leave | `/leave/viewLeaveList` | Read-only | Date filters |
| My Info | `/pim/viewPersonalDetails` | Read-only | Sub-page tabs |

---

## STEP 2: GENERATION

### What Happens?

The framework reads the discovery JSON and generates Gherkin test specifications (BDD format) that describe what the application does.

### Command:
```bash
npm run gherkin:generate -- --discovery workflow-discovery-runs/orangehrm-full-discovery-20260924g/discovery.json --output feature_specs/orangehrm-full-20260924g
```

### Generated Files:

Each page gets a `.feature` file with test scenarios.

**Example: Login Feature** (`login.feature`)
```gherkin
Feature: Login to OrangeHRM
  Background:
    Given I am on the login page

  Scenario: User logs in with valid credentials
    When I enter username "Admin"
    And I enter password "password"
    And I click the Login button
    Then I should see the Dashboard
    And the URL should contain "/dashboard/index"

  Scenario: Login rejects invalid credentials
    When I enter username "Admin"
    And I enter password "wrongpassword"
    And I click the Login button
    Then I should see "Invalid credentials"

  Scenario: Login requires credentials
    When I click Login without entering credentials
    Then I should see "Required"
```

**Example: Dashboard Feature** (`dashboard.feature`)
```gherkin
Feature: Navigate OrangeHRM Modules
  Background:
    Given I am logged in as "Admin"
    And I am on the Dashboard

  Scenario: User opens Admin module
    When I click "Admin" link
    Then I should see "User Management" heading

  Scenario: User opens PIM module
    When I click "PIM" link
    Then I should see "Employee Information" heading

  Scenario: User opens Leave module
    When I click "Leave" link
    Then I should see "Leave List" heading
```

### Output Structure:
```
feature_specs/orangehrm-full-20260924g/
├── login.feature
├── dashboard.feature
├── admin.feature
├── pim.feature
├── leave.feature
├── time.feature
├── recruitment.feature
├── myinfo.feature
├── performance.feature
├── directory.feature
├── claim.feature
├── buzz.feature
└── handoff.json          (Metadata)
```

---

## STEP 3: EXECUTION

### What Happens?

The framework runs Cucumber, which executes each scenario using Playwright. For each step:
- Find the element using locators
- Perform action (click, fill, submit)
- Assert expected result
- Take screenshots on failure

### Command:
```bash
npm run pipeline -- \
  --url https://opensource-demo.orangehrmlive.com/web/index.php/auth/login \
  --discovery workflow-discovery-runs/orangehrm-full-discovery-20260924g/discovery.json \
  --features feature_specs/orangehrm-full-20260924g \
  --generate \
  --run \
  --parallel 4 \
  --self-heal
```

`--self-heal` is a compatibility alias for `--self-healing-mode safe-auto`.
The safer default is `off`; choose `observe` to review proposals without using
them, or `approval-required` to fail with a repair recommendation. In
`safe-auto`, only unique, visible, enabled, high-confidence candidates for
non-destructive actions can be used. Submit, delete, create, update, payment,
permission, and password-change actions are never automatically repaired.
Every decision and its sanitized evidence is available in
`qa-runs/<run-id>/self-healing/` and in the HTML **Self-Healing Decision**
section. The original feature steps and assertions remain unchanged; no source
file is automatically rewritten. CI uploads these review artifacts.

### Execution Flow - Scenario Example:

**Scenario:** "User logs in with valid credentials"

```
1. SETUP
   ├─ Open browser
   ├─ Navigate to: https://opensource-demo.orangehrmlive.com/web/index.php/auth/login
   └─ Wait for page to load

2. STEPS
   Step 1: Enter username "Admin"
   ├─ Find element: page.getByLabel("Username")
   ├─ Fill with: "Admin"
   └─ ✓ PASS

   Step 2: Enter password
   ├─ Find element: page.getByLabel("Password")
   ├─ Fill with: [environment variable QA_ADMIN_PASSWORD]
   └─ ✓ PASS

   Step 3: Click Login button
   ├─ Find element: page.getByRole("button", name="Login")
   ├─ Click
   ├─ Wait for navigation
   └─ ✓ PASS

3. ASSERTIONS
   Step 4: See Dashboard
   ├─ Assert element visible: "Dashboard" heading
   └─ ✓ PASS

   Step 5: URL contains "/dashboard/index"
   ├─ Current URL: https://opensource-demo.orangehrmlive.com/web/index.php/dashboard/index
   └─ ✓ PASS

4. CLEANUP
   ├─ Close browser
   └─ Record result
```

### Parallel Execution:

With `--parallel 4`, the framework runs 4 tests simultaneously:

```
Worker 1: login.feature (Login tests)
Worker 2: dashboard.feature (Dashboard tests)
Worker 3: admin.feature (Admin tests)
Worker 4: pim.feature (PIM tests)

...all others queue up
```

### Output During Execution:

```
Running 42 scenarios across 12 feature files...

✓ Login with valid credentials                          2s
✓ Login rejects invalid password                        2s
✓ Login requires credentials                            1s
✓ Dashboard opens                                       1s
✓ User navigates to Admin                              2s
✓ User navigates to PIM                                2s
✓ User navigates to Leave                              2s
...

SUMMARY: 42 passed, 0 failed in 45s
```

---

## STEP 4: REPORTING

### What Happens?

After all tests run, Cucumber generates a JSON report. The framework parses this and creates a human-readable execution report with:
- Pass/fail summary
- Searchable and filterable scenario results
- Application name and feature-grouped scenarios with each step's status and duration
- Self-healing decision artifacts when a non-off mode is enabled
- Screenshot evidence for failed scenarios

### Command:
```bash
# Automatic (happens during --run)
# Or regenerate both reports for an existing run:
node qa-engine/execution-report.mjs qa-runs/<run-id>
```

### Generated Report Structure:

```
qa-runs/20260930-143526/
├── run.json                    (Execution metadata)
├── cucumber.json               (Cucumber raw results)
├── EXECUTION_REPORT.html       (Interactive browser report)
├── EXECUTION_REPORT.md         (Text-friendly report)
├── failure-001-screenshot.png  (Failed test evidence)
└── logs/
    └── debug.log              (Detailed logs)
```

### EXECUTION_REPORT.md Content Example:

```markdown
# Execution Report - OrangeHRM Full Suite

**Run ID:** 20260930-143526
**Date:** Sep 30, 2026 at 2:35 PM
**Duration:** 45 seconds
**Status:** ✓ PASSED

## Summary

| Metric | Value |
|--------|-------|
| Total Scenarios | 42 |
| Passed | 42 |
| Failed | 0 |
| Pass Rate | 100% |

## Test Results

### Login Tests (3 scenarios)
| Scenario | Status | Time | Evidence |
|----------|--------|------|----------|
| User logs in with valid credentials | ✓ PASS | 2s | - |
| Login rejects invalid credentials | ✓ PASS | 2s | - |
| Login requires credentials | ✓ PASS | 1s | - |

### Navigation Tests (9 scenarios)
| Scenario | Status | Time | Evidence |
|----------|--------|------|----------|
| Dashboard opens | ✓ PASS | 1s | - |
| Navigate to Admin | ✓ PASS | 2s | - |
| Navigate to PIM | ✓ PASS | 2s | - |
| Navigate to Leave | ✓ PASS | 2s | - |
| Navigate to Time | ✓ PASS | 2s | - |
| Navigate to Recruitment | ✓ PASS | 2s | - |
| Navigate to Performance | ✓ PASS | 2s | - |
| Navigate to Directory | ✓ PASS | 2s | - |
| Navigate to Buzz | ✓ PASS | 2s | - |

### Detailed Test Pages (30 scenarios)
[... one section per sub-page]

## Failure Details

None.

## Evidence

All screenshots and recordings saved to: `qa-runs/20260930-143526/`

---

Generated: Sep 30, 2026
Framework: QA Agent v4.0
```

---

## Complete End-to-End Workflow

### Timeline: OrangeHRM Test Automation

```
DAY 1: SETUP
├─ Install framework: git clone + npm install
├─ If switching from another app, clear old app data: npm run reset
├─ Create config: npm run setup
│  └─ App name: OrangeHRM
│  └─ URL: https://opensource-demo.orangehrmlive.com/web/index.php/auth/login
│  └─ Credentials: QA_ADMIN_USERNAME, QA_ADMIN_PASSWORD env vars
│  └─ Max pages: 25
└─ Store in: project-config/qa.config.json

DAY 1: DISCOVERY (5 minutes)
├─ Run: npm run discover -- --url https://... --run-id orangehrm-full
├─ Framework:
│  ├─ Opens browser
│  ├─ Logs in automatically
│  ├─ Crawls 25 pages
│  ├─ Takes screenshots & snapshots
│  └─ Generates discovery.json (25 KB)
└─ Output: workflow-discovery-runs/orangehrm-full-discovery-20260924g/

DAY 1: GENERATION (2 minutes)
├─ Run: npm run gherkin:generate
├─ Framework:
│  ├─ Reads discovery.json
│  ├─ Creates Gherkin specs (42 scenarios)
│  └─ Generates 12 .feature files
└─ Output: feature_specs/orangehrm-full-20260924g/

DAY 1: EXECUTION (1 minute)
├─ Run: npm run pipeline -- --run --parallel 4
├─ Framework:
│  ├─ Starts 4 parallel workers
│  ├─ Each worker logs in separately
│  ├─ Executes scenarios
│  ├─ Records pass/fail
│  └─ Takes failure screenshots
└─ Output: qa-runs/20260930-143526/

DAY 1: REPORTING (instant)
├─ Framework generates: EXECUTION_REPORT.html + EXECUTION_REPORT.md
├─ Contents:
│  ├─ Pass rate: 100%
│  ├─ All 42 scenarios passed
│  ├─ Screenshots of evidence
│  └─ Timeline
└─ DONE ✓
```

---

## Key Artifacts Generated

### 1. **discovery.json** (From Discovery)
- **What:** Complete inventory of application
- **Size:** ~25 KB
- **Contains:** All pages, routes, elements, workflows
- **Used by:** Generation step

### 2. **Feature Files** (From Generation)
- **What:** Gherkin BDD specifications
- **Files:** login.feature, dashboard.feature, admin.feature, ...
- **Format:** Human-readable test specifications
- **Used by:** Execution step

### 3. **Execution Report** (From Execution)
- **What:** Results of test execution
- **Formats:** Interactive HTML for browser viewing; Markdown for terminal and PR comments
- **Contents:** Application name, pass/fail, feature-grouped scenarios, per-step status and timing, failure details, and screenshot evidence
- **Location:** qa-runs/20260930-143526/EXECUTION_REPORT.html and `EXECUTION_REPORT.md`

### 4. **Cucumber JSON** (Raw data)
- **What:** Machine-readable test results
- **Used by:** CI/CD systems, dashboards
- **Location:** qa-runs/20260930-143526/cucumber.json

---

## Example: Login Scenario Execution

### What the Framework Does:

```
SCENARIO: User logs in with valid credentials

1. Setup
   └─ Browser opens, navigates to login URL

2. Step: Enter username
   ├─ Action: Find field with label "Username"
   ├─ Execute: page.getByLabel("Username").fill("Admin")
   └─ Result: ✓ Username field filled

3. Step: Enter password
   ├─ Action: Find field with label "Password"
   ├─ Execute: page.getByLabel("Password").fill("password")
   └─ Result: ✓ Password field filled

4. Step: Click Login
   ├─ Action: Find button with text "Login"
   ├─ Execute: page.getByRole("button", name="Login").click()
   ├─ Wait: For navigation to complete
   └─ Result: ✓ Redirected to /dashboard/index

5. Assertion 1: See "Dashboard"
   ├─ Action: Find element with text "Dashboard"
   ├─ Execute: expect(page).toContainText("Dashboard")
   └─ Result: ✓ PASS

6. Assertion 2: URL check
   ├─ Action: Check current URL
   ├─ Execute: expect(page.url()).toContain("/dashboard/index")
   └─ Result: ✓ PASS

7. Result
   └─ Status: ✓ PASSED (Time: 2s)
```

---

## Run against a selected environment

Use the read-only Playwright smoke command to verify that the selected
environment URL opens successfully:

```bash
npm run test -- --env qa
npm run test -- --env staging
npm run test -- --env production
```

QA can be configured in the ignored `qa.config.local.json` `environment`
object. Staging and production use the ignored
`project-config/environments.json`, copied from
`project-config/environments.example.json`. Replace `.example.invalid`
placeholders with approved URLs. Supply credentials as
`QA_ADMIN_USERNAME` / `QA_ADMIN_PASSWORD`,
`STAGING_ADMIN_USERNAME` / `STAGING_ADMIN_PASSWORD`, or
`PROD_ADMIN_USERNAME` / `PROD_ADMIN_PASSWORD` as appropriate. The smoke test
does not submit a login form. Reports include the selected environment and
credential variable names, but not secret values.

## Minimal Configuration Required

**project-config/qa.config.json**
```json
{
  "application": {
    "name": "OrangeHRM",
    "url": "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login",
    "locale": "en-US"
  },
  "authentication": {
    "usernameEnv": "QA_ADMIN_USERNAME",
    "passwordEnv": "QA_ADMIN_PASSWORD",
    "strategy": "native"
  },
  "discovery": {
    "maxPages": 25,
    "probeInvalidLogin": false,
    "headed": false
  },
  "execution": {
    "parallel": 4,
    "timeout": 120000,
    "tags": "not @manual and not @wip"
  }
}
```

**Environment Variables**
```bash
export QA_ADMIN_USERNAME=<approved-test-user>
export QA_ADMIN_PASSWORD=<approved-test-password>
```

---

## Automatic Execution with GitHub Actions

Once pushed to GitHub, tests run automatically on every PR.

**Trigger:** GitHub Actions CI/CD
```yaml
# Auto-run on PR, daily schedule, or manual trigger
- On PR to main/develop
- Daily at 2 AM UTC
- Manual trigger via GitHub UI
```

**Result:** PR comment with execution report
```
✓ OrangeHRM Tests Passed
├─ 42 scenarios run
├─ 42 passed
├─ 0 failed
├─ Duration: 45s
└─ Report: [Click to view]
```

---

## Framework Capabilities Summary

| Capability | Details |
|-----------|---------|
| **Discovery** | Crawl any website, identify pages, map workflows |
| **Authentication** | Auto-login (supports username/password, OAuth, API tokens) |
| **Content Detection** | Identify stable vs random content, A/B test variants |
| **Test Generation** | Auto-generate Gherkin BDD specs from discovery |
| **Execution** | Run tests in parallel with Playwright + Cucumber |
| **Reporting** | Generate detailed execution reports with evidence |
| **CI/CD** | GitHub Actions automation (PR, schedule, manual) |
| **Scale** | Supports any number of pages/scenarios |
| **Customization** | Per-project config, custom hooks, reusable steps |

---

## Workflow Duration

| Step | Time |
|------|------|
| Discovery | 3-5 minutes (crawl + screenshot) |
| Generation | 1-2 minutes (spec creation) |
| Execution | 1-2 minutes (parallel run, 4 workers) |
| Reporting | Instant |
| **Total** | **~10 minutes** |

---

## What Gets Tested

Based on discovery, framework auto-tests:

✓ **Navigation** - Can users reach all pages?
✓ **Login** - Does authentication work?
✓ **Forms** - Are search/filter fields visible?
✓ **Validation** - Do validation messages appear?
✓ **Content** - Is expected text present?
✓ **Page Load** - Do pages load without errors?

---

## Next Steps for Your Use

1. **Reset old app data**: `npm run reset` (only when switching to a different app)
2. **Setup**: `npm run setup` + enter app details
3. **Discover**: `npm run discover -- --url <app-url> --run-id my-app`
4. **Generate**: `npm run gherkin:generate`
5. **Execute**: `npm run pipeline -- --run --parallel 4`
6. **View Report**: Open `qa-runs/<timestamp>/EXECUTION_REPORT.html` in a browser; use `.md` for the text version
7. **Automate**: Push to GitHub → Tests run automatically on PR

---

## Support Files

- **Framework Guide**: FRAMEWORK-GUIDE.md
- **Configuration Guide**: project-config/README.md
- **API Documentation**: [In code comments]
