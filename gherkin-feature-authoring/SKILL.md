---
name: gherkin-feature-authoring
description: >-
  Authors Behave-compatible Gherkin feature files from a validated workflow
  discovery bundle containing discovery.json and, when available, its rendered
  WORKFLOW REPORT.md. Use when converting discovered web application workflows
  into BDD scenarios, creating Gherkin feature files, writing business-readable
  test specifications, creating traceability information, or preparing feature
  files for a later Python Playwright Page Object framework. Works with React,
  Angular, Vue, Appian, and server-rendered applications. Offline transformation
  only; does NOT open a browser, crawl, execute tests, generate step definitions,
  Page Objects, environment.py, or Python automation code.
---

# Gherkin Feature Authoring

## Mission

Convert a validated workflow discovery bundle into clean, business-readable, Behave-compatible Gherkin feature files.

**Input:** workflows, states, actions, requirements, scenarios, locators, test data, evidence, approvals, coverage, gaps (from discovery).

**Output:** one `.feature` per included workflow, `FEATURE_REPORT.md`, `handoff.json`, traceability for the later framework skill.

## Completion boundary

**This skill DOES:** read `discovery.json` and optional `WORKFLOW REPORT.md`; validate bundle; author features; preserve incomplete/blocked/unverified status; tag appropriately; verify outputs; report results.

**This skill DOES NOT:** open a browser; crawl; execute UI; run tests or `behave`; generate Python, step definitions, Page Objects, `environment.py`, `behave.ini`, `requirements.txt`, or fixtures; invoke workflow-discovery; modify the source discovery run; implement the framework skill.

Generated feature files are **specifications**, not proof the application passed.

## Required resources

Before authoring, read relative to this skill:

| Resource | Purpose |
|----------|---------|
| [references/authoring-procedure.md](references/authoring-procedure.md) | Bundle verification, selection, determinism, verification |
| [references/gherkin-contract.md](references/gherkin-contract.md) | Behave dialect, tags, steps, secrets |
| [references/traceability-contract.md](references/traceability-contract.md) | Output layout, join keys, report sections |
| [assets/feature-template.feature](assets/feature-template.feature) | Structural template only |
| [assets/report-template.md](assets/report-template.md) | FEATURE_REPORT sections |
| [scripts/slugify.mjs](scripts/slugify.mjs) | Deterministic slugs |
| [scripts/verify-features.mjs](scripts/verify-features.mjs) | Post-generation verification |

Discovery schema: **1.0.0** only ([ui-workflow-discovery/assets/discovery.schema.json](../ui-workflow-discovery/assets/discovery.schema.json)). If `schemaVersion != "1.0.0"`, STOP.

## Schema bridge

| Concept | Discovery field |
|---------|-----------------|
| Workflow | `workflowGoals[]` |
| Scenario → workflow | Match `scenario.steps[].actionId` to goal `observedPath`; else `scenario.pageIds` vs pages on path; else lowest-ordered goal. No duplicate cross-workflow scenarios. |
| Feature file | `<workflow-slug>.feature` from goal text or goal `id` |
| Steps | `actions[].kind` + templates in gherkin-contract |
| `@manual` | Mutating `risk`, `approvalId`, blocked/incomplete outcomes |
| `@wip` | Dependent locator `status !== "verified"` |

`null` means unknown—never treat as false.

## Phase 0 — Resolve inputs and output

**Source:** run directory with `discovery.json` (e.g. `workflow-discovery-runs/<run-id>/`).

**Output (default):** `feature_specs/<app-slug>-<UTC-run-id>/` — separate from discovery; never modify source.

If output directory exists: STOP (no overwrite/merge).

If multiple runs and user did not pick one: list run ID, target URL, workflow count, scenario count; ask user. Never silently pick newest.

## Phase 1 — Load and verify

- `discovery.json` is canonical; report is supporting context only.
- STOP if: missing/unreadable JSON; unsupported schema; missing required roots; no `workflowGoals` and no `scenarios`.
- Degraded mode: missing report, `partial`/`blocked` run, unresolved IDs—author only what exists; record limitations.

## Phases 2–5 — Understand, select, status, test data

- Map state graph; same URL transitions = modal/wizard/SPA—describe observable outcomes in Gherkin.
- Default: include all workflow goals and matching scenarios.
- `@manual` for unobserved/blocked/incomplete/approval-required; `@wip` for unverified locators—do not invent steps or locators.
- Inline test data only when sensitivity is `synthetic`, `sanitized`, or `public`; otherwise use business phrasing. Never put passwords, tokens, or secrets in Gherkin.

## Phases 6–9 — Author features

Follow [references/gherkin-contract.md](references/gherkin-contract.md): one provenance comment, required `@domain_<slug>`, no `Rule:`, business-readable steps, max 5 allowlisted tags per scenario.

## Phase 10 — Determinism

Stable order: discovery array order, then sort by entity `id`. Same bundle → same files, scenarios, steps, tags, traceability.

## Phases 11–12 — Provenance and FEATURE_REPORT.md

One provenance comment per feature: `# Provenance: discoveryRun=<run.id> source=<path>`.

Generate `FEATURE_REPORT.md` (13 sections per traceability contract) and `handoff.json`.

## Phase 13 — Verification

Run:

```bash
node scripts/verify-features.mjs <absolute-output-dir> --manifest handoff.json
```

Report each check PASSED / FAILED / SKIPPED. Behave parse only if Python+Behave available—never install packages.

## Phases 14–15 — Readiness and final response

Rollup: `ready` | `review_required` | `blocked` (do not upgrade because generation succeeded).

Provide links to output dir, each `.feature`, `FEATURE_REPORT.md`; counts; verification summary; business flow summary; top open questions.

**Intended future execution (do not run):** `behave --tags=-@manual --tags=-@wip`

## STOP

After features, report, verification, and handoff—do not implement the framework skill.
