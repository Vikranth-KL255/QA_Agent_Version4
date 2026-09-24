# Gherkin contract

Behave-compatible Gherkin. Application technology does not change these rules.

## Feature structure

```gherkin
# Provenance: discoveryRun=<run.id> source=<path-to-discovery.json>
@domain_<app_slug>
Feature: <workflow goal as business title>

  @smoke
  Scenario: <scenario title>
    Given <business precondition>
    When <user action>
    Then <business outcome>
```

- Exactly **one** provenance comment at top of file.
- No other comments in `.feature` files.
- **No** `Rule:` keyword.
- Feature-level **required** tag: `@domain_<app_slug>` (slug from target URL host or run scope).

## Scenario tags (closed allowlist)

Maximum **5** tags per scenario (excluding feature-level domain tag).

| Tag | Use |
|-----|-----|
| `@domain_<slug>` | Feature level only (workflow domain) |
| `@manual` | Blocked, incomplete, unobserved, approval-required paths |
| `@wip` | Unverified/stale locators |
| `@positive` | Happy path |
| `@negative` | Expected failure |
| `@boundary` | Limit-related |
| `@validation` | Field/format validation |
| `@smoke` | Critical path |
| `@regression` | Broader regression |

Pattern: `@domain_*` at feature level must match `^@domain_[a-z0-9][a-z0-9_-]*$`. Other tags must match exactly the allowlist names above.

Do not invent tags.

## Step phrasing

- Business-readable; actor = "the user" unless role is explicit in discovery.
- Quote literal values: `When the user enters "Python" in the search field`
- One clear business assertion per `Then` when possible.
- No CSS, XPath, `#id`, `get_by_*`, MCP refs, or discovery entity IDs in step text.

## Step templates by `action.kind`

Map discovery `actions[].kind` (case-insensitive) to step patterns:

| kind | Template |
|------|----------|
| `navigate`, `goto` | `Given the user is on the "<page>" page` |
| `click` | `When the user selects "<control>"` |
| `fill`, `type`, `enter` | `When the user enters "<value>" in the "<field>" field` — only for non-sensitive string input |
| `fill` (element constraint `credential:username`) | `When the user enters the approved username in the "<field>" field` |
| `fill` (sensitive, or no recorded value) | `When the user enters the approved test value in the "<field>" field` |
| `fill` (input `invalid test value`) | `When the user enters an invalid test value in the "<field>" field` |
| `select` | `When the user selects "<option>" from "<field>"` |
| `submit` | `When the user submits the "<button>"` |
| `assert_visible` | `Then the user sees the "<field>" field`, `Then the user sees the "<button>" button`, or `Then the user sees "<element>"` by element kind |
| `assert_text` | `Then the application displays "<text>"` |
| `assert_url` | `Then the page address contains "<route>"` |
| `wait` | `When the user waits until "<text>" is displayed` — use `waitCondition` when present |
| other / unknown | `When the user performs "<kind>" on "<target>"` — has no runner definition, so the scenario is tagged `@manual` |

Every template above except the last has a matching definition in
`qa-engine/gherkin-steps.mjs`; `authoring.test.mjs` fails if they drift apart.

Use one `Given` per scenario from `scenario.preconditions`: authentication
wording maps to `Given the user is authenticated`, and entry/reachability
wording maps to `Given the user is on the application entry page`. Repeated
consecutive keywords are rendered as `And`. Tag scenarios from `scenario.type`
(`@positive`, `@negative`, `@boundary`, `@validation`), add `@smoke` to
executable positive scenarios, and tag scenarios without a `Then` as `@manual`.

## Scenario Outline

Use only when discovery `testData` includes explicit example rows (array of objects or documented examples). Every Examples row must trace to discovery data. Never invent boundary values or error messages.

Do not use Scenario Outline to smuggle passwords—use approved-credential phrasing instead.

## Secret handling (scan patterns)

Generated output must not match (case-insensitive), except in provenance path strings:

- `password\s*[:=]`
- `bearer\s+`
- `api[_-]?key`
- `csrf`
- `session[_-]?id\s*[:=]`
- `authorization:\s*bearer`

## Test data sensitivity

Inline values in Gherkin only when `testData.sensitivity` is `synthetic`, `sanitized`, or `public`.

Otherwise:

- `When the user enters the approved test value`
- `When the user submits the authorized record`
