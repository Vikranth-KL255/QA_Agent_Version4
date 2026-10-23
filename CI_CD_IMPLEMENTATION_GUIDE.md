# CI/CD Implementation Guide - GitHub Actions Automation

This document explains the CI/CD implementation that was built in **Phase 2**. It details how tests run automatically on GitHub, what triggers them, and how to customize the behavior.

---

## Overview

The framework includes a **fully automated GitHub Actions CI/CD pipeline** that:
- ✅ Runs on every PR to main/develop
- ✅ Runs on a daily schedule (2 AM UTC)
- ✅ Can be triggered manually from GitHub UI
- ✅ Automatically posts results to PR comments
- ✅ Saves browser-ready HTML and Markdown execution reports as workflow artifacts

The HTML artifact shows the configured application name, feature-grouped
scenarios, and each test step's result and duration. Download the workflow
artifact and open `EXECUTION_REPORT.html` in a browser; the Markdown report is
used for the PR comment and text-based review.

**No manual test execution needed** — push code → tests run automatically → results appear on PR.

### Reusing the framework for a new project

When switching from one application to another, do not delete the framework code itself. First clear the generated run data and local project values, then point the project config at the new app.

```bash
npm run reset
npm run setup
```

`npm run reset` removes project-specific outputs such as discovery runs, generated feature files, QA execution folders, and local app secret files. It preserves reusable repository-level Copilot skills under `.github/skills/`, including the Taste guidance for user-facing UI and HTML reports. This keeps the same reusable QA framework available for the next project without carrying over old app data.

---

## Architecture

```
Developer pushes code to GitHub
            ↓
GitHub detects trigger (PR, schedule, or manual)
            ↓
GitHub Actions workflow starts
            ↓
Checkout code
            ↓
Setup Node.js & Playwright
            ↓
Select the execution environment (qa by default)
            ↓
Run Discovery (crawl app)
            ↓
Run Generation (create specs)
            ↓
Run Execution (run tests in parallel)
            ↓
Run Reporting (generate report)
            ↓
Post results to PR comment
            ↓
Upload HTML and Markdown reports as artifacts
            ↓
✅ Done
```

---

## Environment-Aware Execution

The local smoke command supports `qa`, `staging`, and `production`:

```bash
npm run test -- --env qa
npm run test -- --env staging
npm run test -- --env production
```

The smoke test opens the selected `baseUrl` using Playwright and checks for a
successful HTTP response. It validates the selected environment's credential
references before browser launch, but does not log in. QA can be overridden in
the ignored `qa.config.local.json`; staging and production are configured in
the ignored `project-config/environments.json`, copied from
`project-config/environments.example.json`. Replace only the example
`.invalid` URLs with authorized environment URLs.

The environment-aware runtime expects these GitHub Actions secrets (or
equivalent protected environment variables):

| Environment | Username secret | Password secret |
| --- | --- | --- |
| QA | `QA_ADMIN_USERNAME` | `QA_ADMIN_PASSWORD` |
| Staging | `STAGING_ADMIN_USERNAME` | `STAGING_ADMIN_PASSWORD` |
| Production | `PROD_ADMIN_USERNAME` | `PROD_ADMIN_PASSWORD` |

The environment-aware pipeline and Gherkin commands accept `--env <name>` and
default to `qa`; `--url <url>` can override the selected base URL. The
environment must also be selected in the GitHub Actions command before
running a non-QA job. **The checked-in GitHub Actions workflow still uses the
legacy `QA_USERNAME` / `QA_PASSWORD` mapping.** Adding the new secrets alone
does not switch that workflow to the environment-aware variables; update its
command and secret mapping before running staging or production from CI.
Reports record the environment, sanitized URL, and credential variable names,
never resolved secret values.

## GitHub Actions Workflow File

**Location:** `.github/workflows/qa-pipeline.yml`

### Complete Workflow Code:

```yaml
name: QA Pipeline - Automated Testing

on:
  pull_request:
    branches: [main, develop]
    types: [opened, synchronize, reopened]
  schedule:
    - cron: '0 2 * * *'  # Daily at 2 AM UTC
  workflow_dispatch:      # Manual trigger from GitHub UI

jobs:
  qa-pipeline:
    runs-on: ubuntu-latest
    timeout-minutes: 30

    steps:
      - name: Checkout code
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: '18'

      - name: Install dependencies
        run: npm ci

      - name: Install Playwright browsers
        run: npx playwright install --with-deps

      - name: Read project config
        id: config
        run: |
          CONFIG=$(cat project-config/qa.config.json)
          echo "appName=$(echo $CONFIG | jq -r '.application.name')" >> $GITHUB_OUTPUT
          echo "appUrl=$(echo $CONFIG | jq -r '.application.url')" >> $GITHUB_OUTPUT

      - name: Run Discovery
        run: |
          npm run discover -- \
            --url "${{ steps.config.outputs.appUrl }}" \
            --run-id "${{ github.run_id }}-discovery"
        env:
          QA_USERNAME: ${{ secrets.QA_USERNAME }}
          QA_PASSWORD: ${{ secrets.QA_PASSWORD }}

      - name: Run Full Pipeline (Generation + Execution + Reporting)
        run: |
          npm run pipeline -- \
            --url "${{ steps.config.outputs.appUrl }}" \
            --discovery "workflow-discovery-runs/${{ github.run_id }}-discovery/discovery.json" \
            --features "feature_specs/${{ github.run_id }}" \
            --generate \
            --run \
            --parallel 4
        env:
          QA_USERNAME: ${{ secrets.QA_USERNAME }}
          QA_PASSWORD: ${{ secrets.QA_PASSWORD }}

      - name: Upload execution report
        if: always()
        uses: actions/upload-artifact@v4
        with:
          name: qa-execution-report
          path: |
            qa-runs/*/EXECUTION_REPORT.html
            qa-runs/*/EXECUTION_REPORT.md
            qa-runs/*/self-healing/
            qa-runs/*/self-healing.jsonl
          retention-days: 30

      - name: Post results to PR
        if: github.event_name == 'pull_request'
        uses: actions/github-script@v7
        with:
          script: |
            const fs = require('fs');
            const reports = fs.readdirSync('qa-runs').sort().reverse();
            const latestRun = reports[0];
            const reportPath = `qa-runs/${latestRun}/EXECUTION_REPORT.md`;
            
            if (fs.existsSync(reportPath)) {
              const report = fs.readFileSync(reportPath, 'utf8');
              github.rest.issues.createComment({
                issue_number: context.issue.number,
                owner: context.repo.owner,
                repo: context.repo.repo,
                body: `## 🤖 QA Test Results\n\n${report}`
              });
            }

      - name: Set job status
        if: always()
        run: |
          REPORT=$(cat qa-runs/$(ls -t qa-runs | head -1)/EXECUTION_REPORT.md)
          if echo "$REPORT" | grep -q "failed\|0 passed"; then
            echo "::error::Tests failed"
            exit 1
          fi
```

---

## Configuration Files

### 1. Project Configuration

**Location:** `project-config/qa.config.json`

This file tells the CI/CD **what to test** and **how to test it**.

```json
{
  "application": {
    "name": "OrangeHRM",
    "url": "https://opensource-demo.orangehrmlive.com/web/index.php/auth/login",
    "locale": "en-US"
  },
  "authentication": {
    "usernameEnv": "QA_USERNAME",
    "passwordEnv": "QA_PASSWORD",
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
  },
  "testData": {
    "searchKeywords": [],
    "recordIds": []
  },
  "reporting": {
    "saveLocally": true,
    "slackWebhook": null,
    "emailRecipients": []
  }
}
```

**Key Fields:**
- `application.url` — The app to test (required)
- `discovery.maxPages` — How many pages to crawl
- `execution.parallel` — Number of parallel workers (4-8 recommended)
- `execution.timeout` — Test timeout in milliseconds
- `execution.tags` — Which tests to run (skip @manual tests)

---

### 2. CI Trigger Configuration

**Location:** `project-config/ci-schedule.json`

Customize **when** tests run.

```json
{
  "triggers": [
    {
      "name": "on_pr",
      "enabled": true,
      "event": "pull_request",
      "branches": ["main", "develop"],
      "description": "Run tests on every PR to main/develop"
    },
    {
      "name": "on_schedule_daily",
      "enabled": true,
      "event": "schedule",
      "cron": "0 2 * * *",
      "timezone": "UTC",
      "description": "Run tests daily at 2 AM UTC"
    },
    {
      "name": "manual",
      "enabled": true,
      "event": "workflow_dispatch",
      "description": "Manual trigger from GitHub UI"
    }
  ],
  "notifications": {
    "postToPR": true,
    "slack": {
      "enabled": false,
      "webhook": null
    },
    "email": {
      "enabled": false,
      "recipients": []
    }
  },
  "filters": {
    "branches": ["main", "develop"],
    "skipPaths": ["docs/**", "README.md"],
    "prLabels": ["qa-required"]
  }
}
```

**Customization Examples:**

Change daily schedule (example: 6 AM UTC):
```json
"cron": "0 6 * * *"
```

Run every 4 hours:
```json
"cron": "0 */4 * * *"
```

Run on specific branch only:
```json
"branches": ["main"]
```

Disable daily schedule, keep PR only:
```json
{
  "name": "on_schedule_daily",
  "enabled": false,
  ...
}
```

---

## GitHub Secrets Configuration

Tests need credentials. Store them securely in GitHub Secrets:

### Setup (One-time):

1. Go to GitHub Repository → Settings → Secrets and variables → Actions

2. Click "New repository secret"

3. Add these secrets:
   - **Name:** `QA_USERNAME`
     **Value:** `Admin`
   
   - **Name:** `QA_PASSWORD`
     **Value:** `<actual-password>`

4. Click "Add secret"

**Workflow accesses them as:**
```bash
env:
  QA_USERNAME: ${{ secrets.QA_USERNAME }}
  QA_PASSWORD: ${{ secrets.QA_PASSWORD }}
```

**Security:** Secrets are encrypted and never logged in workflow output.

---

## How It Works - Step by Step

### Scenario 1: Developer Creates PR

```
1. Developer pushes branch to GitHub
2. GitHub creates PR to main
3. GitHub Actions workflow triggered automatically
4. Workflow runs in background (5-10 minutes)
5. Test results posted as PR comment
6. Developer sees: ✓ 42 passed, 0 failed
7. PR can be merged with confidence
```

### Scenario 2: Daily Scheduled Run

```
Every day at 2 AM UTC:
1. GitHub Actions starts workflow (no code push needed)
2. Tests run against production app
3. Report saved as artifact
4. Email notification sent (optional)
5. Slack notification sent (optional)
```

### Scenario 3: Manual Trigger

```
1. Go to GitHub → Actions → QA Pipeline
2. Click "Run workflow"
3. Optionally select branch
4. Click "Run workflow"
5. Tests start immediately
6. View progress in real-time
7. Download report when done
```

---

## Execution Flow in GitHub Actions

### What Happens Inside the Workflow:

```
┌─────────────────────────────────────────────────┐
│ GITHUB ACTIONS WORKFLOW EXECUTION               │
├─────────────────────────────────────────────────┤
│                                                 │
│ 1. SETUP (1 minute)                             │
│    ├─ Checkout code from GitHub                 │
│    ├─ Install Node.js 18                        │
│    ├─ npm ci (clean install)                    │
│    └─ Install Playwright browsers               │
│                                                 │
│ 2. DISCOVERY (3-5 minutes)                      │
│    ├─ Read qa.config.json                       │
│    ├─ Get app URL from config                   │
│    ├─ Run: npm run discover                     │
│    ├─ Crawl website with login                  │
│    └─ Generate discovery.json                   │
│                                                 │
│ 3. GENERATION (1-2 minutes)                     │
│    ├─ Read discovery.json                       │
│    ├─ Run: npm run gherkin:generate             │
│    └─ Create feature files (.feature)           │
│                                                 │
│ 4. EXECUTION (2-4 minutes)                      │
│    ├─ Run: npm run pipeline --run               │
│    ├─ Start 4 parallel workers                  │
│    ├─ Each worker runs test scenarios           │
│    └─ Record pass/fail for each                 │
│                                                 │
│ 5. REPORTING (instant)                          │
│    ├─ Generate HTML + Markdown execution reports│
│    ├─ Create cucumber.json                      │
│    └─ Upload as artifact                        │
│                                                 │
│ 6. POST TO PR (instant)                         │
│    ├─ Read EXECUTION_REPORT.md                  │
│    ├─ Post comment to PR                        │
│    └─ Show: ✅ 42 passed, ❌ 0 failed           │
│                                                 │
│ TOTAL TIME: 8-15 minutes                        │
│                                                 │
└─────────────────────────────────────────────────┘
```

---

## PR Comment Example

When tests complete, this comment appears on your PR:

```
## 🤖 QA Test Results

**Run ID:** 20260930-143526
**Status:** ✅ PASSED

| Metric | Value |
|--------|-------|
| Total Scenarios | 42 |
| Passed | 42 |
| Failed | 0 |
| Pass Rate | 100% |
| Duration | 45 seconds |

### Test Results Summary

**Login Tests** (3 passed)
- ✅ User logs in with valid credentials
- ✅ Login rejects invalid password
- ✅ Login requires credentials

**Navigation Tests** (9 passed)
- ✅ Dashboard opens
- ✅ Navigate to Admin
- ✅ Navigate to PIM
- ✅ Navigate to Leave
- ✅ Navigate to Time
- ✅ Navigate to Recruitment
- ✅ Navigate to Performance
- ✅ Navigate to Directory
- ✅ Navigate to Buzz

**Detailed Test Pages** (30 passed)
- ✅ All sub-page scenarios passing

📊 **Full Report:** [Download Artifact](github.com/.../artifacts)
```

---

## Customization Examples

### Example 1: Change Parallel Workers from 4 to 8

**File:** `project-config/qa.config.json`

```json
{
  ...
  "execution": {
    "parallel": 8,  // Changed from 4
    "timeout": 120000,
    "tags": "not @manual and not @wip"
  }
}
```

**Result:** Tests run faster (8 workers instead of 4)

---

### Example 2: Skip Slow Tests in CI

**File:** `project-config/qa.config.json`

```json
{
  ...
  "execution": {
    "parallel": 4,
    "timeout": 120000,
    "tags": "not @manual and not @wip and not @slow"  // Added @slow filter
  }
}
```

**File:** `feature_specs/*/some.feature`

```gherkin
Feature: Complex workflow
  
  @slow
  Scenario: Long running test
    Given I do something complex
    When I wait for 5 minutes
    Then validation completes
```

**Result:** @slow scenarios skipped in CI, run only locally

---

### Example 3: Add Slack Notifications

**File:** `project-config/ci-schedule.json`

```json
{
  "notifications": {
    "postToPR": true,
    "slack": {
      "enabled": true,
      "webhook": "https://hooks.slack.com/services/YOUR/WEBHOOK/URL"
    }
  }
}
```

**File:** `.github/workflows/qa-pipeline.yml` (add step)

```yaml
- name: Send Slack notification
  if: always()
  uses: slackapi/slack-github-action@v1
  with:
    webhook-url: ${{ secrets.SLACK_WEBHOOK }}
    payload: |
      {
        "text": "QA Tests: ${{ job.status }}"
      }
```

**Result:** Slack message sent after tests complete

---

### Example 4: Run Only on PRs, Disable Daily Schedule

**File:** `project-config/ci-schedule.json`

```json
{
  "triggers": [
    {
      "name": "on_pr",
      "enabled": true,  // Keep enabled
      ...
    },
    {
      "name": "on_schedule_daily",
      "enabled": false,  // Disable daily
      ...
    },
    {
      "name": "manual",
      "enabled": true,  // Keep manual option
      ...
    }
  ]
}
```

**Result:** Tests run only on PR, not on schedule

---

### Example 5: Run on Every Commit to Any Branch

**File:** `.github/workflows/qa-pipeline.yml`

Change from:
```yaml
on:
  pull_request:
    branches: [main, develop]
  schedule:
    - cron: '0 2 * * *'
  workflow_dispatch:
```

To:
```yaml
on:
  push:
    branches: [main, develop, feature/*]  # Added
  pull_request:
    branches: [main, develop]
  schedule:
    - cron: '0 2 * * *'
  workflow_dispatch:
```

**Result:** Tests run on every push to any branch

---

## Viewing Test Results

### 1. In PR Comment (Automatic)
- View in GitHub PR page
- See summary table
- Click "Download Artifact" for full report

### 2. In GitHub Actions Tab
```
1. Go to GitHub repo
2. Click "Actions" tab
3. Click workflow run
4. Scroll to "Artifacts" section
5. Download "qa-execution-report"
6. Open EXECUTION_REPORT.html in a browser, or EXECUTION_REPORT.md for text
```

### 3. Artifact Contents
```
qa-execution-report/
├── EXECUTION_REPORT.html
├── EXECUTION_REPORT.md
├── cucumber.json
├── run.json
└── failure-*.png (if any failures)
```

---

## Environment Variables Used

| Variable | Purpose | Source |
|----------|---------|--------|
| `QA_ADMIN_USERNAME` / `QA_ADMIN_PASSWORD` | QA environment credentials | GitHub Secrets (environment-aware command) |
| `STAGING_ADMIN_USERNAME` / `STAGING_ADMIN_PASSWORD` | Staging credentials | GitHub Secrets (environment-aware command) |
| `PROD_ADMIN_USERNAME` / `PROD_ADMIN_PASSWORD` | Production credentials | GitHub Secrets (environment-aware command) |
| `QA_USERNAME` / `QA_PASSWORD` | Legacy QA workflow mapping | GitHub Secrets (current checked-in workflow) |
| `GITHUB_TOKEN` | Post comments to PR | Automatic (GitHub) |
| `CI` | Indicates CI environment | Automatic (GitHub) |

---

## Troubleshooting CI/CD

### Issue 1: "Credentials not found"

**Error:** Workflow fails with "QA_USERNAME not set"

**Solution:**
1. Go to GitHub Settings → Secrets
2. Add `QA_USERNAME` and `QA_PASSWORD`
3. Re-run workflow

---

### Issue 2: "Tests timeout after 30 minutes"

**Error:** Workflow killed after 30 minutes

**Solution:** Reduce timeout or parallel workers

```json
{
  "execution": {
    "parallel": 2,  // Reduce from 4
    "timeout": 60000  // Reduce from 120000
  }
}
```

---

### Issue 3: "Browsers not installed"

**Error:** "Chromium not found"

**Solution:** Step is in workflow automatically:
```yaml
- name: Install Playwright browsers
  run: npx playwright install --with-deps
```

This runs on every workflow, no action needed.

---

### Issue 4: "App URL not accessible from GitHub"

**Error:** "Connection timeout" during discovery

**Solution:** Make sure app is accessible from public internet
```bash
# Test connectivity
curl https://your-app.com/login
```

If app is internal, either:
- Make it publicly accessible
- Use GitHub self-hosted runners
- Test against staging/demo server instead

---

## Security Best Practices

### 1. Protect Secrets
- ❌ Never commit credentials to repo
- ✅ Use GitHub Secrets for all passwords
- ✅ Rotate credentials regularly

### 2. Limit Branch Access
```yaml
on:
  pull_request:
    branches: [main, develop]  # Not all branches
```

### 3. Require Status Check
1. Go to GitHub Settings → Branches
2. Select main branch
3. Enable "Require status checks to pass"
4. Select "QA Pipeline" check
5. Now PR can't merge until tests pass

### 4. Review Workflow File
- Only trusted users should edit `.github/workflows/`
- Use branch protection rules
- Require code review before merge

---

## Advanced: Manual Workflow Dispatch

**Option 1: Via GitHub UI**
1. Go to Actions tab
2. Click "QA Pipeline"
3. Click "Run workflow"
4. Select branch
5. Click "Run"

**Option 2: Via GitHub CLI**
```bash
gh workflow run qa-pipeline.yml -r main
```

---

## Complete Setup Checklist

- [ ] Clone repository
- [ ] Create `project-config/qa.config.json`
- [ ] Add `QA_USERNAME` to GitHub Secrets
- [ ] Add `QA_PASSWORD` to GitHub Secrets
- [ ] Create test PR to main
- [ ] Verify workflow runs automatically
- [ ] Verify results appear in PR comment
- [ ] (Optional) Customize `ci-schedule.json`
- [ ] (Optional) Add Slack notifications
- [ ] (Optional) Set branch protection rules
- [ ] Done! 🎉

---

## Summary

| Feature | Details |
|---------|---------|
| **Trigger Types** | PR, Daily schedule, Manual |
| **Execution Time** | 8-15 minutes |
| **Parallel Workers** | Configurable (default: 4) |
| **Result Notification** | PR comment + Artifact |
| **Credentials** | GitHub Secrets (secure) |
| **Customization** | YAML workflow + JSON config |
| **Cost** | Free (GitHub Actions free tier) |

**With this CI/CD setup, your tests run automatically. No manual intervention needed!** 🚀
