# Locator contract

Playwright locators recorded during discovery must be **reusable in automation**, verified against the **live UI** in the **current state**.

## Preferred strategies (in order)

1. `page.get_by_role(role, { name })` — buttons, links, headings, textbox, combobox, etc.
2. `page.get_by_label(text)` — form fields with associated labels
3. `page.get_by_test_id(id)` — stable `data-testid` (common on React apps)
4. `page.get_by_placeholder(text)` — when label is absent and placeholder is stable
5. `page.get_by_text(text, { exact })` — only when text is unique in scope
6. Constrained CSS — last resort; must document why semantic locators failed

Use [scripts/locator-utils.mjs](../scripts/locator-utils.mjs) to build approved recipe strings.

## Recorded locator object

Each verified locator must include:

| Field | Requirement |
|-------|-------------|
| `id` | Stable discovery ID |
| `elementId` | Link to element entity |
| `stateId` | State where verified |
| `expression` | Full Playwright Python-style or documented language string (e.g. `page.get_by_role("button", name="Save")`) |
| `recipe` | Structured recipe from locator-utils |
| `uniqueness` | Evidence: count=1 or scoped parent + count=1 |
| `actionability` | Evidence: visible, enabled (if required), not obscured |
| `rechecks` | Array of { stateId, timestamp, passed } after re-render or re-entry |
| `status` | `verified` \| `stale` \| `blocked` \| `unknown` |

## Do NOT use

- Transient MCP element IDs or snapshot `ref` values as locators
- Blind `.first()` or `.nth()` without documented uniqueness proof
- Coordinate clicks or force-click shortcuts as the primary locator
- Unverified pseudo-CSS (long generated IDs, volatile hashes)
- Mixing locator syntax from different browser providers

## Uniqueness verification

Before recording `verified`:

1. In the active state, confirm the locator resolves to exactly one target **or** document an intentional scope (e.g. within `dialog` or `region` locator).
2. Record the verification method (snapshot query, CDP, or MCP inspection)—not screenshot coordinates.

If multiple matches: narrow with `filter`, parent scope, or role+name; do not default to `.first()`.

## Actionability verification

Confirm the element can receive the intended action in this state:

- Visible (or intentionally hidden with documented pattern)
- Enabled for click/type when action requires it
- Not covered by overlay (or document required dismiss step)

## Re-check policy

Recheck locators after:

- Client-side re-render (common on React)
- Tab or dialog open/close
- Table sort/filter/pagination
- Safe re-entry to the same state

Update `rechecks` or set `stale` if verification fails.

## Risk classification (for actions using locator)

Link locator to action risk: `read_only` | `navigation` | `mutating` | `unknown`.

Mutating actions require approval per discovery procedure.
