# Workflow Discovery Report

<!-- Generated from discovery.json by render-report.mjs. Do not hand-edit claims inconsistent with JSON. -->

## Run summary

| Field | Value |
|-------|-------|
| Run ID | orangehrm-login-20260923 |
| Platform | react |
| Target URL | https://opensource-demo.orangehrmlive.com/web/index.php/auth/login |
| Scope | Public unauthenticated login screen only |
| Status | partial |
| Readiness | review_required |
| Started | 2026-09-23T07:35:00.000Z |
| Finished | 2026-09-23T07:40:00.000Z |

### Limits used

- Max states: 100
- Max actions: 300
- Max records per type: 3
- Wait timeout (ms): 30000

### Authentication

Method: none; landmark: Login heading visible

### Counts

| Metric | Count |
|--------|-------|
| Pages | 1 |
| Workflow goals | 1 |
| States | 1 |
| Actions | 2 |
| Locators verified | 5 |
| Scenarios | 1 |
| Screenshots | 0 |
| Blockers | 1 |

## Executive summary

Discovery partial; readiness **review_required**.

## Workflow goals

### wg-orangehrm-login-screen: Unauthenticated user reaches the OrangeHRM login screen

- Status: observed
- Entry state: state-orangehrm-login
- Observed path: assert_visible → assert_visible
- Completion: Login heading and login controls are visible


## Pages

### OrangeHRM Login (`page-orangehrm-login`)

- Purpose: Public authentication entry screen
- Route: /web/index.php/auth/login
- States: 1


## Requirements

- **req-login-form** (confirmed): The public entry screen exposes username, password, and login controls. — _Live accessibility snapshot_

## Scenarios

### View the OrangeHRM login screen (`scn-login-screen-001`)

  1. Verify the login heading and controls are visible.

- Expected: The login screen is visible without submitting credentials.
- Review: review_required


## Coverage

### Page `page-orangehrm-login` (`cov-orangehrm-login`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 1 | 1 |


## Locators

- `loc-login-heading`: `page.get_by_role("heading", name="Login")` (state: state-orangehrm-login)
- `loc-username`: `page.get_by_role("textbox", name="Username")` (state: state-orangehrm-login)
- `loc-password`: `page.get_by_role("textbox", name="Password")` (state: state-orangehrm-login)
- `loc-login-button`: `page.get_by_role("button", name="Login")` (state: state-orangehrm-login)
- `loc-forgot-password`: `page.get_by_text("Forgot your password?", exact=True)` (state: state-orangehrm-login)

## Blockers and frontier

- **authentication**: Authenticated OrangeHRM workflows require an approved authentication method and explicit permission to use authorized test credentials or a manual session. (`blk-authentication-required`)

**Unvisited branches:** —

**Missing approvals:** `Authentication and any post-login navigation`

**Missing requirements:** —

**Locator gaps:** —

**Validation gaps:** `Post-login workflow coverage`, `Authentication failure validation`

## Validation

Ran: 2026-09-23T07:40:00.000Z; passed: **true**

## Evidence index

- `ev-login-observation` (note): Live accessibility snapshot and screenshot confirmed the public login heading, username field, secret-entry field, Login button, and account-recovery control. No credentials or entered values were captured.

## Limitations

- Only the public login screen was inspected.
- Authenticated workflows were not attempted.
- No credentials or session state were stored.
