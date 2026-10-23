# How to Run QA Automation Framework - Demo Guide

This guide walks you through running the complete framework end-to-end with OrangeHRM as the demo application.

---

## Prerequisites

### System Requirements
- Node.js 18+ (Check: `node --version`)
- npm 8+ (Check: `npm --version`)
- Git
- Playwright browsers installed

### Installation (First Time Only)

```bash
# Clone the repo
git clone https://github.com/Vikranth-KL255/QA_Agent_Version4.git
cd QA_Agent_Version4

# Install dependencies
npm install

# Install Playwright browsers
npx playwright install
```

---

## Quick Demo (5 minutes)

Run the pre-configured OrangeHRM demo:

```bash
npm run demo:orangehrm:full
```

**What this does:**
- Uses pre-discovered OrangeHRM data
- Generates test specs automatically
- Runs 42 test scenarios
- Generates execution report
- **Total Time:** ~2-3 minutes

**Output:** `qa-runs/<timestamp>/EXECUTION_REPORT.html` (browser view) and `EXECUTION_REPORT.md` (text/PR view)

### Run an environment smoke check

After configuring local environment URLs and credentials, run the read-only
Playwright smoke check for the target environment:

```bash
npm run test -- --env qa
npm run test -- --env staging
npm run test -- --env production
```

QA can be configured in the optional `environment` object in ignored
`qa.config.local.json`. Staging and production use entries in ignored
`project-config/environments.json`, copied from
`project-config/environments.example.json`; replace the `.example.invalid`
URLs with approved URLs. Set the corresponding `*_ADMIN_USERNAME` and
`*_ADMIN_PASSWORD` environment variables before each run. The command checks
that the application URL responds successfully but does not log in. Reports
include the selected environment, sanitized URL, and credential variable names
only.

---

## Full Demo (Step-by-Step) - 10 minutes

Follow these 4 steps to see the complete workflow:

### STEP 1: DISCOVERY (5 minutes)

Crawl OrangeHRM and discover all pages:

```bash
npm run discover -- \
  --url https://opensource-demo.orangehrmlive.com/web/index.php/auth/login \
  --run-id orangehrm-demo-$(date +%s)
```

**What happens:**
- Opens OrangeHRM login page
- Automatically logs in as Admin/Admin
- Clicks through all navigation links
- Captures page structure
- Takes screenshots
- Generates `discovery.json`

**Output Location:**
```
workflow-discovery-runs/orangehrm-demo-[timestamp]/
├── discovery.json
├── WORKFLOW_REPORT.md
├── screenshots/
└── snapshots/
```

**Time:** ~3-5 minutes

---

### STEP 2: GENERATION (1 minute)

Convert discovery into test specifications:

```bash
npm run gherkin:generate -- \
  --discovery workflow-discovery-runs/orangehrm-demo-[timestamp]/discovery.json \
  --output feature_specs/orangehrm-demo-[timestamp]
```

**Replace `[timestamp]` with actual folder name from Step 1**

**What happens:**
- Reads discovery.json
- Creates Gherkin BDD specs
- Generates .feature files
- One file per page/workflow

**Output Location:**
```
feature_specs/orangehrm-demo-[timestamp]/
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
└── handoff.json
```

**Time:** ~1 minute

---

### STEP 3: EXECUTION (2 minutes)

Run all tests in parallel:

```bash
npm run pipeline -- \
  --url https://opensource-demo.orangehrmlive.com/web/index.php/auth/login \
  --discovery workflow-discovery-runs/orangehrm-demo-[timestamp]/discovery.json \
  --features feature_specs/orangehrm-demo-[timestamp] \
  --generate \
  --run \
  --self-healing-mode observe \
  --parallel 4
```

**What happens:**
- Starts 4 parallel test workers
- Each logs in to OrangeHRM
- Executes test scenarios
- Records pass/fail for each
- Takes failure screenshots
- Generates Cucumber JSON report

**Output Location:**
```
qa-runs/[timestamp]/
├── run.json
├── cucumber.json
├── EXECUTION_REPORT.html
├── EXECUTION_REPORT.md
├── self-healing/ (when a non-off mode detects a locator failure)
├── logs/
└── failure-*.png (if any failures)
```

Self-healing defaults to `off`. For a first demo, `observe` is useful: it records
candidate repairs but does not use them, so the original step still fails.
`safe-auto` may use only unique, visible, enabled, high-confidence replacements
for non-destructive actions. `approval-required` records a recommendation and
does not apply it. The unchanged scenario assertions still decide pass/fail;
locators and feature files are never rewritten. Review decisions in the HTML
report's **Self-Healing Decision** section and the JSON artifacts under
`self-healing/`. See [qa-engine/README.md](qa-engine/README.md) for scoring,
privacy, limitations, and review guidance.

**Time:** ~2 minutes

---

### STEP 4: VIEW REPORT

Open the interactive report in a browser:

```
qa-runs/[timestamp]/EXECUTION_REPORT.html
```

For a text version in the terminal:

```bash
cat qa-runs/[timestamp]/EXECUTION_REPORT.md
```

**Report Contents:**
- ✓ Pass/fail summary
- ✓ Searchable and filterable scenario results
- ✓ Scenarios grouped by feature, with status and duration for each test step
- ✓ Failure details and screenshots
- ✓ Failure details (if any)

---

## Alternative: All-in-One Pipeline

Run discovery + generation + execution in one command:

```bash
npm run pipeline -- \
  --url https://opensource-demo.orangehrmlive.com/web/index.php/auth/login \
  --discovery workflow-discovery-runs/orangehrm-full-discovery-20260924g/discovery.json \
  --features feature_specs/orangehrm-full-20260924g \
  --generate \
  --run \
  --parallel 4
```

**Time:** ~3 minutes total

---

## Using Your Own Application

### Reset before switching to a new project

Use this when you want to keep the same framework but remove old application data before starting a different project:

```bash
npm run reset
```

This clears generated discovery folders, feature specs, QA run folders, and local app-specific files while leaving the reusable framework code in place. Repository-level Copilot skills under `.github/skills/`, including the Taste UI design guidance, are preserved.

### Option 1: Interactive Setup

```bash
npm run setup
```

**Prompts:**
```
Application name: MyApp
Application URL: https://myapp.com/login
Username env var: MY_APP_USERNAME
Password env var: MY_APP_PASSWORD
Max pages to discover: 25
Parallel workers: 4
```

**Creates:** `project-config/qa.config.json`

Then run:
```bash
export MY_APP_USERNAME=testuser
export MY_APP_PASSWORD=testpass
npm run discover -- --url https://myapp.com/login --run-id myapp-demo-1
```

### Option 2: Manual Configuration

Create `project-config/qa.config.json`:
```json
{
  "application": {
    "name": "MyApp",
    "url": "https://myapp.com/login"
  },
  "authentication": {
    "usernameEnv": "MY_APP_USERNAME",
    "passwordEnv": "MY_APP_PASSWORD",
    "strategy": "native"
  },
  "discovery": {
    "maxPages": 25
  },
  "execution": {
    "parallel": 4
  }
}
```

Then run:
```bash
export MY_APP_USERNAME=admin
export MY_APP_PASSWORD=password
npm run discover -- --url https://myapp.com/login --run-id myapp-demo-1
npm run gherkin:generate -- --discovery workflow-discovery-runs/myapp-demo-1/discovery.json
npm run pipeline -- --url https://myapp.com/login --discovery workflow-discovery-runs/myapp-demo-1/discovery.json --features feature_specs/myapp-demo-1 --run
```

---

## Running Individual Tests

### Run specific feature file:

```bash
npx cucumber-js feature_specs/orangehrm-demo-[timestamp]/login.feature
```

### Run with specific tag:

```bash
npx cucumber-js --tags "@login"
```

### Run headless (default):

```bash
npm run pipeline -- --run
```

### Run with browser visible (debugging):

```bash
npm run pipeline -- --run --headed
```

---

## Viewing Results

### Human-Readable Report:
```bash
cat qa-runs/[timestamp]/EXECUTION_REPORT.md
```

### Interactive Browser Report:
Open `qa-runs/[timestamp]/EXECUTION_REPORT.html` in your browser to see the
application name, feature-grouped scenarios, and the status and duration of
each step.

### Raw Test Results (JSON):
```bash
cat qa-runs/[timestamp]/cucumber.json
```

### Failure Screenshots:
```
qa-runs/[timestamp]/failure-*.png
```

### Debug Logs:
```bash
cat qa-runs/[timestamp]/logs/debug.log
```

---

## Troubleshooting

### Tests timing out:
```bash
npm run pipeline -- --run --timeout 180000
```

### Browser crashes:
```bash
npx playwright install
npm run pipeline -- --run --headed
```

### Credential issues:
```bash
# Verify env vars are set
echo $QA_ADMIN_USERNAME
echo $QA_ADMIN_PASSWORD

# Set them if missing
export QA_ADMIN_USERNAME=<approved-test-user>
export QA_ADMIN_PASSWORD=<approved-test-password>
```

### Permission denied:
```bash
npm run pipeline -- --run --no-sandbox
```

---

## Expected Output (Successful Run)

```
Running 42 scenarios across 12 feature files...

✓ Login with valid credentials                          2s
✓ Login rejects invalid password                        2s
✓ Login requires credentials                            1s
✓ Dashboard opens                                       1s
✓ User navigates to Admin                              2s
✓ User navigates to PIM                                2s
✓ User navigates to Leave                              2s
✓ User navigates to Time                               2s
✓ User navigates to Recruitment                        2s
✓ User navigates to Performance                        2s
✓ User navigates to Directory                          2s
✓ User navigates to Claim                              2s
✓ User navigates to Buzz                               2s
[... more scenarios ...]

SUMMARY: 42 passed, 0 failed in 45s

Browser report: qa-runs/20260930-143526/EXECUTION_REPORT.html
Markdown report: qa-runs/20260930-143526/EXECUTION_REPORT.md
```

---

## Quick Reference Commands

| Task | Command |
|------|---------|
| **Quick demo** | `npm run demo:orangehrm:full` |
| **Discover app** | `npm run discover -- --url <url> --run-id <name>` |
| **Generate specs** | `npm run gherkin:generate -- --discovery <path>` |
| **Run tests** | `npm run pipeline -- --url <url> --discovery <path> --features <path> --run` |
| **Observe locator repairs** | Add `--self-healing-mode observe` to the pipeline command |
| **Safely auto-repair eligible locators** | Add `--self-healing-mode safe-auto` to the pipeline command |
| **Setup config** | `npm run setup` |
| **Run with browser visible** | `npm run pipeline -- --run --headed` |
| **View report in browser** | Open `qa-runs/<timestamp>/EXECUTION_REPORT.html` |
| **View report in terminal** | `cat qa-runs/<timestamp>/EXECUTION_REPORT.md` |

---

## Demo Walkthrough (Real Example)

### Start:
```bash
cd QA_Agent_Version4
npm run demo:orangehrm:full
```

### Watch:
- Terminal shows test execution
- Each scenario passes/fails in real-time
- Progress bar shows completion

### End:
```
✓ PASSED: 42/42 scenarios in 45 seconds

Browser report: qa-runs/20260930-143526/EXECUTION_REPORT.html
Markdown report: qa-runs/20260930-143526/EXECUTION_REPORT.md
```

### View Report:
- Open `EXECUTION_REPORT.html` in a browser for searchable scenario results and failure evidence
- Use `EXECUTION_REPORT.md` for a text-friendly summary

---

## Next Steps After Demo

1. **Run on your app:** `npm run setup` + provide your URL
2. **Customize tests:** Edit .feature files in `feature_specs/`
3. **Add custom steps:** Extend `qa-engine/gherkin-steps.mjs`
4. **Set up CI/CD:** Push to GitHub → tests run automatically
5. **Review results:** Check execution reports after each run

---

## Support

- **Documentation:** See FRAMEWORK-GUIDE.md
- **Issues:** Check git repo issues
- **Config Help:** See project-config/README.md
