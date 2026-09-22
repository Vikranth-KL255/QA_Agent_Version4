# React platform adapter

Load after `run.platform` is set to `react`. Applies UI quirks and locator hints only; phases and JSON schema are unchanged.

## Recognition signals

- Root mount (`#root`, `#__next`), client-side routing
- React component patterns, MUI/Chakra/Ant Design landmarks (optional)
- `data-testid` attributes in DOM

If the app is Appian-backed but uses custom React chrome, prefer evidence: set `react` only when the discovered surface is a React SPA you are testing directly.

## Navigation and state

- **Client routing**: route path + query + hash may matter; still require tab/modal/wizard step in `state.identity`.
- **Modals and drawers**: separate states from underlying page; locators scoped to dialog container.
- **Wizards**: step index or step title in state identity.
- **Virtualized lists**: rows may not be in DOM until scroll; document scroll/wait preconditions for actions.

## Re-renders

React re-renders frequently. Recheck locators after:

- State updates from typing (debounced search)
- Context/provider changes
- Route transitions without full page load

## Mutating actions

Same approval gates as the core procedure (create, edit, save, delete, upload, export, etc.).

- Do **not** assume Appian-style immediate Create.
- Do **not** assume a Submit always exists—observe save-on-blur, auto-save, or optimistic UI from live evidence.

## Locator hints

- Prefer `get_by_role`, `get_by_label`, `get_by_test_id`.
- Treat stable `data-testid` as first-class when present.
- Avoid CSS tied to CSS-module hashes (`Button_primary_x7f2a`).
- For combobox/autocomplete: role `combobox` + option list visibility; record wait conditions.

## Common landmarks (examples)

- App shell: nav, header, main content region
- Forms: submit/cancel, field-level errors (`role=alert` or `aria-invalid`)
- Toasts/snackbars: capture as assertion targets; may be ephemeral

## Workflows

Typical goals: auth, CRUD screens, search/filter tables, multi-step forms, settings.

Deep links (`/items/123/edit`) may skip list preconditions—align with user scope before skipping steps.
