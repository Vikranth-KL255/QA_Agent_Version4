# Appian platform adapter

Load after `run.platform` is set to `appian`. Applies UI quirks and locator hints only; phases and JSON schema are unchanged.

## Recognition signals

- Appian URL patterns (`/suite/`, Tempo, sites)
- SAIL-driven UI, record views, actions, tasks
- Appian-specific landmarks (site name, record tabs, action bars)

If uncertain, keep `platform: unknown` until evidence supports `appian`.

## Navigation and state

- **Sites / Tempo**: entry may be site-specific; state includes site, page, and record context.
- **Records**: record type, record ID or display identifier, active tab (Summary, Related, etc.).
- **Actions**: may open dialogs, new tabs, or inline forms—record dialog step in `state.identity`.
- **Tasks**: task list vs task form are distinct states.

URL plus record ID is still insufficient without tab/dialog/step and role.

## Mutating actions (Appian-specific)

- An Appian **Create** button may perform the operation immediately; do not assume a later Submit is required.
- **Process launch** and **document generation** often persist server-side state.
- **Task-completing Close** or **Cancel** may complete or abandon work—treat as approval-required.

Always classify commit timing from **live evidence** on this environment.

## Record sampling

- Maximum **3** representative records per record type unless user approves more.
- Never assume an old tenant, record ID, or workflow from a prior run is still valid.
- Use only authorized test data.

## Locator hints

- Prefer `get_by_role` and `get_by_label` for buttons, links, and fields.
- Appian-generated DOM IDs are often volatile; avoid unless uniqueness is proven in-session.
- Grids and paging: scope locators to the active grid region; recheck after sort/filter/page.
- Rich text and picker widgets may need role+name or label with parent scope.

## Common landmarks (examples—not exhaustive)

- Post-login: site navigation, user menu, Tempo header
- Record: record title, tab strip, action bar
- Task: task name, assignee, complete/submit controls

Verify landmarks on the target environment; do not copy from documentation alone.

## Workflows

Typical goal types: create record, update record, submit task, run action, search/filter list, export (approval-required).

Unvisited action links on a record are **candidate branches** until traversed.
