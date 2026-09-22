# Output contract

Canonical entities in `discovery.json` (schema v1.0.0). All cross-references use stable string IDs.

## Schema version

`schemaVersion`: `"1.0.0"`

## Run (`run`)

| Field | Description |
|-------|-------------|
| `id` | Unique run ID (timestamp-based recommended) |
| `startedAt` / `finishedAt` | ISO 8601 |
| `targetUrl` | Entry URL |
| `platform` | `appian` \| `react` \| `unknown` |
| `scope` | Human-readable scope |
| `limits` | Actual limits used (states, actions, recordsPerType, waitTimeoutMs) |
| `locale` / `viewport` | Browser settings or null |
| `status` | `in_progress` \| `complete` \| `partial` \| `blocked` |
| `readiness` | `ready` \| `review_required` \| `blocked` |
| `authentication` | Method, landmark, evidence IDs—no secrets |

## Pages (`pages[]`)

- `id`, `name`, `purpose`, `route`, `entryPath`, `role`
- `fields`, `controls` (summary objects)
- `requirementIds`, `scenarioIds`, `coverageId`
- `evidenceIds`

## States (`states[]`)

- `id`, `pageId`, `name`, `description`
- `identity`: route, tab, dialog, role, dataConditions (URL alone insufficient)
- `evidenceIds`

## Elements (`elements[]`)

- `id`, `stateId`, `kind`, `accessibleName`, `label`, `controlType`
- `readOnly`, `required`, `options`, `constraints`

## Locators (`locators[]`)

Per [locator-contract.md](locator-contract.md).

## Actions (`actions[]`)

- `id`, `fromStateId`, `toStateId` (null if incomplete)
- `elementId`, `locatorId`, `kind`, `input`, `risk`, `approvalId`
- `waitCondition`, `outcome`: `success` \| `failure` \| `incomplete` \| `blocked`
- `expected`, `actual`, `sideEffects`, `errors`
- `startedAt`, `endedAt`, `evidenceIds`

## Workflow goals (`workflowGoals[]`)

- `id`, `goal`, `entryStateId`, `preconditions`, `role`, `requiredData`
- `completionCriteria`, `observedPath` (action IDs in order)
- `candidateBranchIds` (unvisited), `status`

## Approvals (`approvals[]`)

- `id`, `workflowGoalId`, `actionIds`, `testData`, `effectCategories`
- `maxOperations`, `cleanupExpectation`, `granted`, `grantedAt`, `notes`

## Requirements (`requirements[]`)

- `id`, `pageId`, `statement`, `type` (acceptance_criteria, user_story, business_rule, etc.)
- `status`: `confirmed` \| `proposed` \| `unknown` \| `conflicting`
- `source`, `evidenceIds`, `conflictWithRequirementId` (optional)

## Scenarios (`scenarios[]`)

- `id`, `title`, `description`, `preconditions`, `steps[]`, `testData`
- `expectedResult`, `postconditions`, `priority`, `priorityRationale`
- `severity`, `severityRationale`, `reviewStatus`
- Each step: `actionId`, `fromStateId`, `toStateId`, `input`, `locatorId`, `waitCondition`, `assertionTargetIds`

## Coverage (`coverage[]`)

Per page `pageId`:

- `positive`, `negative`, `boundary`, `validation`: each `{ applicability, observedCases, proposedCases, gaps, reason }`
- `applicability`: `applicable` \| `not_applicable` \| `unknown`

## Evidence (`evidence[]`)

- `id`, `type`: `screenshot` \| `snapshot` \| `note`
- `relativePath` or `summary` (for notes)
- `capturedAt`, `sanitized`: boolean

## Blockers (`blockers[]`)

- `id`, `kind`, `description`, `workflowGoalId`, `stateId`, `evidenceIds`

## Frontier (`frontier`)

- `unvisitedBranchIds`, `missingApprovals`, `missingRequirements`, `locatorGaps`, `validationGaps`

## Traceability

- Every action links to states and locators.
- Every scenario step links to actions or explicit manual notes.
- Every `confirmed` requirement cites evidence or external source ID.

## Provenance

- `observed` — seen in UI this run
- `supplied` — from user-provided requirements
- `inferred` — proposed, not confirmed

Mark inferred requirements as `proposed`, not `confirmed`.

## Partial findings

Runs may end `partial` with valid JSON. Empty arrays are allowed; use `unknown` rather than omitting required classification fields where schema requires them.

## Readiness claims

| Readiness | Meaning |
|-----------|---------|
| `ready` | Validation passed; critical workflows documented; no unresolved blockers for stated scope |
| `review_required` | Useful handoff but gaps (requirements, locators, approvals) need human review |
| `blocked` | Cannot proceed (auth, environment, denials) |

Do not set `ready` if validation failed or mutating paths were skipped without documented scope adjustment.

## Validation and report

- `validation`: { `ranAt`, `passed`, `errors[]` }
- `report`: { `renderedAt`, `path` }

Set only after running installed scripts.
