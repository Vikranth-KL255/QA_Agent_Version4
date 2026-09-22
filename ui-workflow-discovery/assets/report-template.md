# Workflow Discovery Report

<!-- Generated from discovery.json by render-report.mjs. Do not hand-edit claims inconsistent with JSON. -->

## Run summary

| Field | Value |
|-------|-------|
| Run ID | {{run.id}} |
| Platform | {{run.platform}} |
| Target URL | {{run.targetUrl}} |
| Scope | {{run.scope}} |
| Status | {{run.status}} |
| Readiness | {{run.readiness}} |
| Started | {{run.startedAt}} |
| Finished | {{run.finishedAt}} |

### Limits used

- Max states: {{run.limits.maxStates}}
- Max actions: {{run.limits.maxActions}}
- Max records per type: {{run.limits.maxRecordsPerType}}
- Wait timeout (ms): {{run.limits.waitTimeoutMs}}

### Authentication

{{run.authenticationSummary}}

### Counts

| Metric | Count |
|--------|-------|
| Pages | {{counts.pages}} |
| Workflow goals | {{counts.workflowGoals}} |
| States | {{counts.states}} |
| Actions | {{counts.actions}} |
| Locators verified | {{counts.locatorsVerified}} |
| Scenarios | {{counts.scenarios}} |
| Screenshots | {{counts.screenshots}} |
| Blockers | {{counts.blockers}} |

## Executive summary

{{executiveSummary}}

## Workflow goals

{{workflowGoalsSection}}

## Pages

{{pagesSection}}

## Requirements

{{requirementsSection}}

## Scenarios

{{scenariosSection}}

## Coverage

{{coverageSection}}

## Locators

{{locatorsSection}}

## Blockers and frontier

{{blockersSection}}

{{frontierSection}}

## Validation

{{validationSection}}

## Evidence index

{{evidenceIndex}}

## Limitations

{{limitationsSection}}
