# Traceability contract

## Output directory

```
feature_specs/<app-slug>-<run-id>/
├── <workflow-slug>.feature
├── FEATURE_REPORT.md
└── handoff.json
```

- `app-slug`: from discovery `run.targetUrl` host (slugify) or `run.id` fallback.
- `run-id`: discovery `run.id`.
- Never write into the discovery run directory.

## Join key

```
<featureSlug>|<scenarioId>|<stepIndex>
```

`stepIndex` is 1-based order in generated Gherkin (after sorting discovery steps).

## handoff.json (machine-readable)

```json
{
  "schemaVersion": "1.0.0",
  "discoveryRunId": "...",
  "discoveryPath": "...",
  "generatedAt": "ISO-8601",
  "sourceIntegrity": { "discoveryJsonSha256": "...", "verifiedAt": "..." },
  "features": [
    {
      "featureSlug": "...",
      "workflowGoalId": "...",
      "file": "<workflow-slug>.feature"
    }
  ],
  "traceability": {
    "<featureSlug>|<scenarioId>|<stepIndex>": {
      "gherkinStep": "...",
      "stepType": "Given|When|Then|And|But",
      "actionId": "...",
      "fromStateId": "...",
      "toStateId": "...",
      "locatorId": "...",
      "locatorExpression": "...",
      "requirementIds": [],
      "evidenceIds": [],
      "waitCondition": "...",
      "status": "verified|wip|manual|unknown"
    }
  },
  "counts": {
    "workflowsIncluded": 0,
    "featureFiles": 0,
    "scenarios": 0,
    "gherkinSteps": 0,
    "manualScenarios": 0,
    "wipScenarios": 0,
    "openQuestions": 0
  },
  "readiness": "ready|review_required|blocked",
  "openQuestions": [],
  "verification": {}
}
```

Do not expose join keys or internal IDs inside Gherkin step text.

## FEATURE_REPORT.md — thirteen sections

1. **Summary** — run id, platform, scope, readiness, generation time
2. **Included workflows** — goal id, title, feature file, status
3. **Generated scenarios** — id, title, feature, tags
4. **Status and tags** — manual/wip rationale per scenario
5. **Requirements** — linked requirements and confirmation status
6. **Traceability matrix** — Feature → Scenario → Step → Action → State → Locator → Requirement → Evidence
7. **Step catalogue** — full step metadata per traceability entry
8. **Page / component object maps** — derived from `pages`, `states`, `elements` (specification only, not Python)
9. **Approvals and manual execution** — approval id, action id, effects, targets
10. **Locator re-verification list** — non-verified locators referenced
11. **Open questions manifest** — gaps, conflicts, missing evidence
12. **Framework handoff** — what the next skill consumes and must re-verify
13. **Verification results** — PASSED / FAILED / SKIPPED per check

Use [assets/report-template.md](../assets/report-template.md) as the section skeleton.

## Page / component maps

For each `page` referenced by included workflows:

- Page name, route, purpose
- Components: elements grouped by `stateId` with accessible names and locator ids
- Suggested Page Object name (string label only, e.g. `DashboardPage`) — not a `.py` file

## Framework handoff minimum

The next skill should receive:

- All `.feature` paths
- `handoff.json` traceability map
- List of locators requiring live re-check
- Scenarios tagged `@manual` and `@wip` with reasons
