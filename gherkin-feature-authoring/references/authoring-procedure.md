# Authoring procedure

## Bundle verification

1. Confirm `discovery.json` exists and parses.
2. Confirm `schemaVersion === "1.0.0"`.
3. Confirm required root arrays exist per discovery schema.
4. STOP if neither `workflowGoals` nor `scenarios` contain usable entries.
5. Optionally read `WORKFLOW REPORT.md` for business wording; on conflict, JSON wins—note discrepancy in open questions.

### Source integrity

Record a hash or mtime snapshot of `discovery.json` at start (in `handoff.json`). After authoring, verify source unchanged. If modified unexpectedly, verification FAIL.

## Workflow selection

Include a workflow goal when:

- It is in the user-requested subset, or
- No subset was given (default: all goals).

Include a goal even when it only has preconditions worth expressing, if a scenario maps to it.

## Scenario selection

Include scenario `S` when it maps to an included workflow goal via:

1. **Primary:** any `S.steps[].actionId` appears in goal `observedPath`.
2. **Secondary:** `S.pageIds` intersects page IDs of states referenced by actions on that goal’s path.
3. **Fallback:** attach to the first included goal in `workflowGoals` array order that shares any page with `S.pageIds`.

**Cross-workflow scenarios:** author once in the feature file for the **lowest-ordered** matching workflow goal (array index). Reference from other goals only in traceability—not duplicate Gherkin.

## Observation and status handling

| Discovery signal | Gherkin / report |
|------------------|------------------|
| `workflowGoal.status` candidate/blocked/partial | Preserve; `@manual` if blocked or path incomplete |
| `action.outcome` incomplete/blocked | `@manual`; do not invent success steps |
| `scenario.reviewStatus` draft | Allowed; note in report |
| Unobserved branch | Do not author as observed scenario |

Do not upgrade status to observed.

## Locator handling

- Locator expressions live in FEATURE_REPORT and `handoff.json` only.
- `locator.status === "verified"`: normal traceability.
- Otherwise: `@wip` on scenario if step depends on it; open question + framework re-verify list.

## Determinism

- Workflow goals: document order in `workflowGoals`.
- Scenarios per feature: sort by `scenario.id` ascending.
- Steps: sort by `step.order` ascending.
- Tags: sort lexicographically after domain tag at feature level.

## Verification checklist

Run [verify-features.mjs](../scripts/verify-features.mjs) and record:

1. Gherkin parse (Behave if available)
2. Structure (provenance, domain tag, no Rule)
3. Tags (allowlist, max 5)
4. Step hygiene
5. Secret scan
6. Count reconciliation
7. Output boundary (no forbidden Python artifacts)
8. Source integrity

## Recovery

| Issue | Action |
|-------|--------|
| Missing WORKFLOW REPORT | Degraded mode; JSON only |
| Unresolved actionId on step | Skip step text invention; `@manual` + open question |
| Empty workflow subset | STOP with reason |
| Output dir exists | STOP; new timestamped dir |
