# Workflow Discovery Report

<!-- Generated from discovery.json by render-report.mjs. Do not hand-edit claims inconsistent with JSON. -->

## Run summary

| Field | Value |
|-------|-------|
| Run ID | orangehrm-full-discovery-20260924g |
| Platform | react |
| Target URL | https://opensource-demo.orangehrmlive.com/web/index.php/auth/login |
| Scope | Safe same-origin reachable workflow inventory |
| Status | complete |
| Readiness | review_required |
| Started | 2026-09-24T08:36:42.887Z |
| Finished | 2026-09-24T08:38:29.840Z |

### Limits used

- Max states: 25
- Max actions: 500
- Max records per type: 3
- Wait timeout (ms): 30000

### Authentication

Method: native credentials from environment; landmark: Login form no longer visible after submit

### Counts

| Metric | Count |
|--------|-------|
| Pages | 21 |
| Workflow goals | 21 |
| States | 21 |
| Actions | 78 |
| Locators verified | 78 |
| Scenarios | 23 |
| Screenshots | 23 |
| Blockers | 1 |

## Executive summary

Discovery complete; readiness **review_required**.

## Workflow goals

### wg-web-index-php-auth-login: Log in to the application

- Status: observed
- Entry state: state-web-index-php-auth-login
- Observed path: fill → fill → submit → assert_text → assert_url → submit → assert_text → fill → assert_text
- Completion: The login form disappears and the landing page is shown

### wg-web-index-php-dashboard-index: View Dashboard after login

- Status: observed
- Entry state: state-web-index-php-dashboard-index
- Observed path: assert_text
- Completion: "Dashboard" is displayed

### wg-web-index-php-admin-viewsystemusers: Open Admin

- Status: observed
- Entry state: state-web-index-php-admin-viewsystemusers
- Observed path: click → assert_text → assert_visible → assert_visible → assert_visible
- Completion: "User Management" is displayed

### wg-web-index-php-pim-viewemployeelist: Open PIM

- Status: observed
- Entry state: state-web-index-php-pim-viewemployeelist
- Observed path: click → assert_text → assert_visible → assert_visible → assert_visible
- Completion: "Employee Information" is displayed

### wg-web-index-php-leave-viewleavelist: Open Leave

- Status: observed
- Entry state: state-web-index-php-leave-viewleavelist
- Observed path: click → assert_text → assert_visible → assert_visible → assert_visible
- Completion: "Leave List" is displayed

### wg-web-index-php-time-viewemployeetimesheet: Open Time

- Status: observed
- Entry state: state-web-index-php-time-viewemployeetimesheet
- Observed path: click → assert_text → assert_visible → assert_visible
- Completion: "Timesheets" is displayed

### wg-web-index-php-recruitment-viewcandidates: Open Recruitment

- Status: observed
- Entry state: state-web-index-php-recruitment-viewcandidates
- Observed path: click → assert_text → assert_visible → assert_visible → assert_visible
- Completion: "Candidates" is displayed

### wg-web-index-php-pim-viewpersonaldetails-empnumber-7: Open My Info

- Status: observed
- Entry state: state-web-index-php-pim-viewpersonaldetails-empnumber-7
- Observed path: click → assert_text → assert_visible → assert_visible
- Completion: "Personal Details" is displayed

### wg-web-index-php-performance-searchevaluateperformancereview: Open Performance

- Status: observed
- Entry state: state-web-index-php-performance-searchevaluateperformancereview
- Observed path: click → assert_text → assert_visible → assert_visible → assert_visible
- Completion: "Manage Reviews" is displayed

### wg-web-index-php-directory-viewdirectory: Open Directory

- Status: observed
- Entry state: state-web-index-php-directory-viewdirectory
- Observed path: click → assert_text → assert_visible → assert_visible
- Completion: "Directory" is displayed

### wg-web-index-php-claim-viewassignclaim: Open Claim

- Status: observed
- Entry state: state-web-index-php-claim-viewassignclaim
- Observed path: click → assert_text → assert_visible → assert_visible → assert_visible
- Completion: "Employee Claims" is displayed

### wg-web-index-php-buzz-viewbuzz: Open Buzz

- Status: observed
- Entry state: state-web-index-php-buzz-viewbuzz
- Observed path: click → assert_text → assert_visible → assert_visible
- Completion: "Buzz" is displayed

### wg-web-index-php-pim-contactdetails-empnumber-7: Open Contact Details

- Status: observed
- Entry state: state-web-index-php-pim-contactdetails-empnumber-7
- Observed path: click → click → assert_text → assert_visible → assert_visible
- Completion: "Address" is displayed

### wg-web-index-php-pim-viewemergencycontacts-empnumber-7: Open Emergency Contacts

- Status: observed
- Entry state: state-web-index-php-pim-viewemergencycontacts-empnumber-7
- Observed path: click → click → assert_text
- Completion: "Assigned Emergency Contacts" is displayed

### wg-web-index-php-pim-viewdependents-empnumber-7: Open Dependents

- Status: observed
- Entry state: state-web-index-php-pim-viewdependents-empnumber-7
- Observed path: click → click → assert_text
- Completion: "Assigned Dependents" is displayed

### wg-web-index-php-pim-viewimmigration-empnumber-7: Open Immigration

- Status: observed
- Entry state: state-web-index-php-pim-viewimmigration-empnumber-7
- Observed path: click → click → assert_text
- Completion: "Assigned Immigration Records" is displayed

### wg-web-index-php-pim-viewjobdetails-empnumber-7: Open Job

- Status: observed
- Entry state: state-web-index-php-pim-viewjobdetails-empnumber-7
- Observed path: click → click → assert_text → assert_visible
- Completion: "Job Details" is displayed

### wg-web-index-php-pim-viewsalarylist-empnumber-7: Open Salary

- Status: observed
- Entry state: state-web-index-php-pim-viewsalarylist-empnumber-7
- Observed path: click → click → assert_text
- Completion: "Assigned Salary Components" is displayed

### wg-web-index-php-pim-viewreporttodetails-empnumber-7: Open Report-to

- Status: observed
- Entry state: state-web-index-php-pim-viewreporttodetails-empnumber-7
- Observed path: click → click → assert_text
- Completion: "Report to" is displayed

### wg-web-index-php-pim-viewqualifications-empnumber-7: Open Qualifications

- Status: observed
- Entry state: state-web-index-php-pim-viewqualifications-empnumber-7
- Observed path: click → click → assert_text
- Completion: "Work Experience" is displayed

### wg-web-index-php-pim-viewmemberships-empnumber-7: Open Memberships

- Status: observed
- Entry state: state-web-index-php-pim-viewmemberships-empnumber-7
- Observed path: click → click → assert_text
- Completion: "Assigned Memberships" is displayed


## Pages

### Login (`page-web-index-php-auth-login`)

- Purpose: Reachable page discovered through safe navigation. Login Username : Admin Password : [redacted] Username Password Login Forgot your password? OrangeHRM OS 5.9 © 2005 - 2026 OrangeHRM, Inc. All rights reserved.
- Route: /web/index.php/auth/login
- States: 1

### Dashboard (`page-web-index-php-dashboard-index`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Dashboard Upgrade Demo Source Time at Work Punched Out Punched Out: Mar 29th at 01:19 PM (GMT 7) 0h 0m Today This Week Sep 21 - Sep 27 0h 0m My 
- Route: /web/index.php/dashboard/index
- States: 1

### Admin (`page-web-index-php-admin-viewsystemusers`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Admin User Management Upgrade Demo Source User Management Job Organization Qualifications Nationalities Corporate Branding Configuration System 
- Route: /web/index.php/admin/viewSystemUsers
- States: 1

### PIM (`page-web-index-php-pim-viewemployeelist`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Configuration Employee List Add Employee Reports Employee Information Employee Name Employee Id Employment Status -- Sel
- Route: /web/index.php/pim/viewEmployeeList
- States: 1

### Leave (`page-web-index-php-leave-viewleavelist`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Leave Upgrade Demo Source Apply My Leave Entitlements Reports Configure Leave List Assign Leave Leave List From Date To Date Show Leave with Sta
- Route: /web/index.php/leave/viewLeaveList
- States: 1

### Time (`page-web-index-php-time-viewemployeetimesheet`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Time Timesheets Upgrade Demo Source Timesheets Attendance Reports Project Info Select Employee Employee Name * Required View Timesheets Pending 
- Route: /web/index.php/time/viewEmployeeTimesheet
- States: 1

### Recruitment (`page-web-index-php-recruitment-viewcandidates`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Recruitment Upgrade Demo Source Candidates Vacancies Candidates Job Title -- Select -- Vacancy -- Select -- Hiring Manager -- Select -- Status -
- Route: /web/index.php/recruitment/viewCandidates
- States: 1

### My Info (`page-web-index-php-pim-viewpersonaldetails-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewPersonalDetails/empNumber/7
- States: 1

### Performance (`page-web-index-php-performance-searchevaluateperformancereview`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Performance Manage Reviews Upgrade Demo Source Configure Manage Reviews My Trackers Employee Trackers Employee Reviews Employee Name Job Title -
- Route: /web/index.php/performance/searchEvaluatePerformanceReview
- States: 1

### Directory (`page-web-index-php-directory-viewdirectory`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Directory Upgrade Demo Source Directory Employee Name Job Title -- Select -- Location -- Select -- Reset Search (151) Records Found A8DCo 4Ys 01
- Route: /web/index.php/directory/viewDirectory
- States: 1

### Claim (`page-web-index-php-claim-viewassignclaim`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Claim Upgrade Demo Source Configuration Submit Claim My Claims Employee Claims Assign Claim Employee Claims Employee Name Reference Id Event Nam
- Route: /web/index.php/claim/viewAssignClaim
- States: 1

### Buzz (`page-web-index-php-buzz-viewbuzz`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz Buzz Upgrade Demo Source Buzz Newsfeed Post Share Photos Share Video Most Recent Posts Most Liked Posts Most Commented Posts Demo Open Source 20
- Route: /web/index.php/buzz/viewBuzz
- States: 1

### Contact Details (`page-web-index-php-pim-contactdetails-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/contactDetails/empNumber/7
- States: 1

### Emergency Contacts (`page-web-index-php-pim-viewemergencycontacts-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewEmergencyContacts/empNumber/7
- States: 1

### Dependents (`page-web-index-php-pim-viewdependents-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewDependents/empNumber/7
- States: 1

### Immigration (`page-web-index-php-pim-viewimmigration-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewImmigration/empNumber/7
- States: 1

### Job (`page-web-index-php-pim-viewjobdetails-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewJobDetails/empNumber/7
- States: 1

### Salary (`page-web-index-php-pim-viewsalarylist-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewSalaryList/empNumber/7
- States: 1

### Report-to (`page-web-index-php-pim-viewreporttodetails-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewReportToDetails/empNumber/7
- States: 1

### Qualifications (`page-web-index-php-pim-viewqualifications-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewQualifications/empNumber/7
- States: 1

### Memberships (`page-web-index-php-pim-viewmemberships-empnumber-7`)

- Purpose: Reachable page discovered through safe navigation. Admin PIM Leave Time Recruitment My Info Performance Dashboard Directory Maintenance Claim Buzz PIM Upgrade Demo Source Demo Source Personal Details Contact Details Emergency Contacts Dependents Immigration Job Salary Report-to Qualificatio
- Route: /web/index.php/pim/viewMemberships/empNumber/7
- States: 1


## Requirements

- **req-web-index-php-auth-login** (confirmed): Login is reachable. — _Live same-origin traversal_
- **req-web-index-php-dashboard-index** (confirmed): Dashboard is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-admin-viewsystemusers** (confirmed): Admin is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewemployeelist** (confirmed): PIM is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-leave-viewleavelist** (confirmed): Leave is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-time-viewemployeetimesheet** (confirmed): Time is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-recruitment-viewcandidates** (confirmed): Recruitment is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewpersonaldetails-empnumber-7** (confirmed): My Info is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-performance-searchevaluateperformancereview** (confirmed): Performance is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-directory-viewdirectory** (confirmed): Directory is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-claim-viewassignclaim** (confirmed): Claim is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-buzz-viewbuzz** (confirmed): Buzz is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-contactdetails-empnumber-7** (confirmed): Contact Details is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewemergencycontacts-empnumber-7** (confirmed): Emergency Contacts is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewdependents-empnumber-7** (confirmed): Dependents is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewimmigration-empnumber-7** (confirmed): Immigration is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewjobdetails-empnumber-7** (confirmed): Job is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewsalarylist-empnumber-7** (confirmed): Salary is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewreporttodetails-empnumber-7** (confirmed): Report-to is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewqualifications-empnumber-7** (confirmed): Qualifications is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-pim-viewmemberships-empnumber-7** (confirmed): Memberships is reachable for an authenticated user. — _Live same-origin traversal_
- **req-web-index-php-auth-login-required** (confirmed): Submitting the login form without credentials shows "Required". — _Live empty-submit probe_

## Scenarios

### User lands on Dashboard and sees "Dashboard" (`scn-web-index-php-dashboard-index-open`)

  1. Dashboard

- Expected: "Dashboard" is displayed
- Review: review_required

### User opens Admin and sees "User Management" (`scn-web-index-php-admin-viewsystemusers-open`)

  1. Navigation to /web/index.php/admin/viewAdminModule
  2. User Management
  3. Username field visible
  4. Employee Name field visible
  5. Reset button visible

- Expected: "User Management" is displayed
- Review: review_required

### User opens PIM and sees "Employee Information" (`scn-web-index-php-pim-viewemployeelist-open`)

  1. Navigation to /web/index.php/pim/viewPimModule
  2. Employee Information
  3. Employee Name field visible
  4. Employee Id field visible
  5. Reset button visible

- Expected: "Employee Information" is displayed
- Review: review_required

### User opens Leave and sees "Leave List" (`scn-web-index-php-leave-viewleavelist-open`)

  1. Navigation to /web/index.php/leave/viewLeaveModule
  2. Leave List
  3. From Date field visible
  4. To Date field visible
  5. Reset button visible

- Expected: "Leave List" is displayed
- Review: review_required

### User opens Time and sees "Timesheets" (`scn-web-index-php-time-viewemployeetimesheet-open`)

  1. Navigation to /web/index.php/time/viewTimeModule
  2. Timesheets
  3. Employee Name field visible
  4. View button visible

- Expected: "Timesheets" is displayed
- Review: review_required

### User opens Recruitment and sees "Candidates" (`scn-web-index-php-recruitment-viewcandidates-open`)

  1. Navigation to /web/index.php/recruitment/viewRecruitmentModule
  2. Candidates
  3. Candidate Name field visible
  4. Keywords field visible
  5. Reset button visible

- Expected: "Candidates" is displayed
- Review: review_required

### User opens My Info and sees "Personal Details" (`scn-web-index-php-pim-viewpersonaldetails-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Personal Details
  3. Employee Full Name field visible
  4. Employee Id field visible

- Expected: "Personal Details" is displayed
- Review: review_required

### User opens Performance and sees "Manage Reviews" (`scn-web-index-php-performance-searchevaluateperformancereview-open`)

  1. Navigation to /web/index.php/performance/viewPerformanceModule
  2. Manage Reviews
  3. Employee Name field visible
  4. From Date field visible
  5. Reset button visible

- Expected: "Manage Reviews" is displayed
- Review: review_required

### User opens Directory and sees "Directory" (`scn-web-index-php-directory-viewdirectory-open`)

  1. Navigation to /web/index.php/directory/viewDirectory
  2. Directory
  3. Employee Name field visible
  4. Reset button visible

- Expected: "Directory" is displayed
- Review: review_required

### User opens Claim and sees "Employee Claims" (`scn-web-index-php-claim-viewassignclaim-open`)

  1. Navigation to /web/index.php/claim/viewClaimModule
  2. Employee Claims
  3. Employee Name field visible
  4. Reference Id field visible
  5. Reset button visible

- Expected: "Employee Claims" is displayed
- Review: review_required

### User opens Buzz and sees "Buzz" (`scn-web-index-php-buzz-viewbuzz-open`)

  1. Navigation to /web/index.php/buzz/viewBuzz
  2. Buzz
  3. What's on your mind? field visible
  4. Post button visible

- Expected: "Buzz" is displayed
- Review: review_required

### User opens Contact Details and sees "Address" (`scn-web-index-php-pim-contactdetails-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/contactDetails/empNumber/7
  3. Address
  4. Street 1 field visible
  5. Street 2 field visible

- Expected: "Address" is displayed
- Review: review_required

### User opens Emergency Contacts and sees "Assigned Emergency Contacts" (`scn-web-index-php-pim-viewemergencycontacts-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewEmergencyContacts/empNumber/7
  3. Assigned Emergency Contacts

- Expected: "Assigned Emergency Contacts" is displayed
- Review: review_required

### User opens Dependents and sees "Assigned Dependents" (`scn-web-index-php-pim-viewdependents-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewDependents/empNumber/7
  3. Assigned Dependents

- Expected: "Assigned Dependents" is displayed
- Review: review_required

### User opens Immigration and sees "Assigned Immigration Records" (`scn-web-index-php-pim-viewimmigration-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewImmigration/empNumber/7
  3. Assigned Immigration Records

- Expected: "Assigned Immigration Records" is displayed
- Review: review_required

### User opens Job and sees "Job Details" (`scn-web-index-php-pim-viewjobdetails-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewJobDetails/empNumber/7
  3. Job Details
  4. Joined Date field visible

- Expected: "Job Details" is displayed
- Review: review_required

### User opens Salary and sees "Assigned Salary Components" (`scn-web-index-php-pim-viewsalarylist-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewSalaryList/empNumber/7
  3. Assigned Salary Components

- Expected: "Assigned Salary Components" is displayed
- Review: review_required

### User opens Report-to and sees "Report to" (`scn-web-index-php-pim-viewreporttodetails-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewReportToDetails/empNumber/7
  3. Report to

- Expected: "Report to" is displayed
- Review: review_required

### User opens Qualifications and sees "Work Experience" (`scn-web-index-php-pim-viewqualifications-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewQualifications/empNumber/7
  3. Work Experience

- Expected: "Work Experience" is displayed
- Review: review_required

### User opens Memberships and sees "Assigned Memberships" (`scn-web-index-php-pim-viewmemberships-empnumber-7-open`)

  1. Navigation to /web/index.php/pim/viewMyDetails
  2. Navigation to /web/index.php/pim/viewMemberships/empNumber/7
  3. Assigned Memberships

- Expected: "Assigned Memberships" is displayed
- Review: review_required

### User logs in with approved credentials (`scn-web-index-php-auth-login-valid`)

  1. Approved username entered
  2. Approved secret entered (never recorded)
  3. Authenticated landing page
  4. Dashboard
  5. /web/index.php/dashboard/index

- Expected: "Dashboard" is displayed
- Review: review_required

### Login requires credentials (`scn-login-required`)

  1. Required-field validation
  2. Required

- Expected: The application displays "Required"
- Review: review_required

### Login rejects an invalid password (`scn-login-invalid`)

  1. Approved username entered
  2. Invalid secret entered
  3. Authenticated landing page
  4. Invalid credentials

- Expected: The application displays "Invalid credentials"
- Review: review_required


## Coverage

### Page `page-web-index-php-dashboard-index` (`cov-web-index-php-dashboard-index`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-admin-viewsystemusers` (`cov-web-index-php-admin-viewsystemusers`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewemployeelist` (`cov-web-index-php-pim-viewemployeelist`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-leave-viewleavelist` (`cov-web-index-php-leave-viewleavelist`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-time-viewemployeetimesheet` (`cov-web-index-php-time-viewemployeetimesheet`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-recruitment-viewcandidates` (`cov-web-index-php-recruitment-viewcandidates`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewpersonaldetails-empnumber-7` (`cov-web-index-php-pim-viewpersonaldetails-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-performance-searchevaluateperformancereview` (`cov-web-index-php-performance-searchevaluateperformancereview`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-directory-viewdirectory` (`cov-web-index-php-directory-viewdirectory`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-claim-viewassignclaim` (`cov-web-index-php-claim-viewassignclaim`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-buzz-viewbuzz` (`cov-web-index-php-buzz-viewbuzz`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-contactdetails-empnumber-7` (`cov-web-index-php-pim-contactdetails-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewemergencycontacts-empnumber-7` (`cov-web-index-php-pim-viewemergencycontacts-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewdependents-empnumber-7` (`cov-web-index-php-pim-viewdependents-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewimmigration-empnumber-7` (`cov-web-index-php-pim-viewimmigration-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewjobdetails-empnumber-7` (`cov-web-index-php-pim-viewjobdetails-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewsalarylist-empnumber-7` (`cov-web-index-php-pim-viewsalarylist-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewreporttodetails-empnumber-7` (`cov-web-index-php-pim-viewreporttodetails-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewqualifications-empnumber-7` (`cov-web-index-php-pim-viewqualifications-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-pim-viewmemberships-empnumber-7` (`cov-web-index-php-pim-viewmemberships-empnumber-7`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | unknown | 0 | 1 | 1 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | unknown | 0 | 0 | 1 |

### Page `page-web-index-php-auth-login` (`cov-web-index-php-auth-login`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
| Positive | applicable | 1 | 0 | 0 |
| Negative | applicable | 1 | 0 | 0 |
| Boundary | unknown | 0 | 0 | 0 |
| Validation | applicable | 1 | 0 | 0 |


## Locators

- `loc-login-username`: `page.get_by_label("Username")` (state: state-web-index-php-auth-login)
- `loc-login-password`: `page.get_by_label("Password")` (state: state-web-index-php-auth-login)
- `loc-login-submit`: `page.get_by_role("button", name="Login")` (state: state-web-index-php-auth-login)
- `loc-login-submit-empty`: `page.get_by_role("button", name="Login")` (state: state-web-index-php-auth-login)
- `loc-login-message-required`: `page.get_by_text("Required", exact=True)` (state: state-web-index-php-auth-login)
- `loc-login-password-invalid`: `page.get_by_label("Password")` (state: state-web-index-php-auth-login)
- `loc-login-message-invalid-credentials`: `page.get_by_text("Invalid credentials", exact=True)` (state: state-web-index-php-auth-login)
- `loc-web-index-php-dashboard-index-admin`: `page.get_by_role("link", name="Admin")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-pim`: `page.get_by_role("link", name="PIM")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-leave`: `page.get_by_role("link", name="Leave")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-time`: `page.get_by_role("link", name="Time")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-recruitment`: `page.get_by_role("link", name="Recruitment")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-my-info`: `page.get_by_role("link", name="My Info")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-performance`: `page.get_by_role("link", name="Performance")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-directory`: `page.get_by_role("link", name="Directory")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-maintenance`: `page.get_by_role("link", name="Maintenance")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-claim`: `page.get_by_role("link", name="Claim")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-dashboard-index-buzz`: `page.get_by_role("link", name="Buzz")` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-contact-details`: `page.get_by_role("link", name="Contact Details")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-emergency-contacts`: `page.get_by_role("link", name="Emergency Contacts")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-dependents`: `page.get_by_role("link", name="Dependents")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-immigration`: `page.get_by_role("link", name="Immigration")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-job`: `page.get_by_role("link", name="Job")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-salary`: `page.get_by_role("link", name="Salary")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-report-to`: `page.get_by_role("link", name="Report-to")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-qualifications`: `page.get_by_role("link", name="Qualifications")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-memberships`: `page.get_by_role("link", name="Memberships")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-dashboard-index-heading-dashboard`: `page.get_by_text("Dashboard", exact=True)` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-admin-viewsystemusers-heading-user-management`: `page.get_by_text("User Management", exact=True)` (state: state-web-index-php-admin-viewsystemusers)
- `loc-web-index-php-admin-viewsystemusers-field-username`: `page.get_by_label("Username")` (state: state-web-index-php-admin-viewsystemusers)
- `loc-web-index-php-admin-viewsystemusers-field-employee-name`: `page.get_by_label("Employee Name")` (state: state-web-index-php-admin-viewsystemusers)
- `loc-web-index-php-admin-viewsystemusers-button-reset`: `page.get_by_role("button", name="Reset")` (state: state-web-index-php-admin-viewsystemusers)
- `loc-web-index-php-pim-viewemployeelist-heading-employee-information`: `page.get_by_text("Employee Information", exact=True)` (state: state-web-index-php-pim-viewemployeelist)
- `loc-web-index-php-pim-viewemployeelist-field-employee-name`: `page.get_by_label("Employee Name")` (state: state-web-index-php-pim-viewemployeelist)
- `loc-web-index-php-pim-viewemployeelist-field-employee-id`: `page.get_by_label("Employee Id")` (state: state-web-index-php-pim-viewemployeelist)
- `loc-web-index-php-pim-viewemployeelist-button-reset`: `page.get_by_role("button", name="Reset")` (state: state-web-index-php-pim-viewemployeelist)
- `loc-web-index-php-leave-viewleavelist-heading-leave-list`: `page.get_by_text("Leave List", exact=True)` (state: state-web-index-php-leave-viewleavelist)
- `loc-web-index-php-leave-viewleavelist-field-from-date`: `page.get_by_label("From Date")` (state: state-web-index-php-leave-viewleavelist)
- `loc-web-index-php-leave-viewleavelist-field-to-date`: `page.get_by_label("To Date")` (state: state-web-index-php-leave-viewleavelist)
- `loc-web-index-php-leave-viewleavelist-button-reset`: `page.get_by_role("button", name="Reset")` (state: state-web-index-php-leave-viewleavelist)
- `loc-web-index-php-time-viewemployeetimesheet-heading-timesheets`: `page.get_by_text("Timesheets", exact=True)` (state: state-web-index-php-time-viewemployeetimesheet)
- `loc-web-index-php-time-viewemployeetimesheet-field-employee-name`: `page.get_by_label("Employee Name")` (state: state-web-index-php-time-viewemployeetimesheet)
- `loc-web-index-php-time-viewemployeetimesheet-button-view`: `page.get_by_role("button", name="View")` (state: state-web-index-php-time-viewemployeetimesheet)
- `loc-web-index-php-recruitment-viewcandidates-heading-candidates`: `page.get_by_text("Candidates", exact=True)` (state: state-web-index-php-recruitment-viewcandidates)
- `loc-web-index-php-recruitment-viewcandidates-field-candidate-name`: `page.get_by_label("Candidate Name")` (state: state-web-index-php-recruitment-viewcandidates)
- `loc-web-index-php-recruitment-viewcandidates-field-keywords`: `page.get_by_label("Keywords")` (state: state-web-index-php-recruitment-viewcandidates)
- `loc-web-index-php-recruitment-viewcandidates-button-reset`: `page.get_by_role("button", name="Reset")` (state: state-web-index-php-recruitment-viewcandidates)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-heading-personal-details`: `page.get_by_text("Personal Details", exact=True)` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-field-employee-full-name`: `page.get_by_label("Employee Full Name")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-pim-viewpersonaldetails-empnumber-7-field-employee-id`: `page.get_by_label("Employee Id")` (state: state-web-index-php-pim-viewpersonaldetails-empnumber-7)
- `loc-web-index-php-performance-searchevaluateperformancereview-heading-manage-reviews`: `page.get_by_text("Manage Reviews", exact=True)` (state: state-web-index-php-performance-searchevaluateperformancereview)
- `loc-web-index-php-performance-searchevaluateperformancereview-field-employee-name`: `page.get_by_label("Employee Name")` (state: state-web-index-php-performance-searchevaluateperformancereview)
- `loc-web-index-php-performance-searchevaluateperformancereview-field-from-date`: `page.get_by_label("From Date")` (state: state-web-index-php-performance-searchevaluateperformancereview)
- `loc-web-index-php-performance-searchevaluateperformancereview-button-reset`: `page.get_by_role("button", name="Reset")` (state: state-web-index-php-performance-searchevaluateperformancereview)
- `loc-web-index-php-directory-viewdirectory-heading-directory`: `page.get_by_text("Directory", exact=True)` (state: state-web-index-php-directory-viewdirectory)
- `loc-web-index-php-directory-viewdirectory-field-employee-name`: `page.get_by_label("Employee Name")` (state: state-web-index-php-directory-viewdirectory)
- `loc-web-index-php-directory-viewdirectory-button-reset`: `page.get_by_role("button", name="Reset")` (state: state-web-index-php-directory-viewdirectory)
- `loc-web-index-php-claim-viewassignclaim-heading-employee-claims`: `page.get_by_text("Employee Claims", exact=True)` (state: state-web-index-php-claim-viewassignclaim)
- `loc-web-index-php-claim-viewassignclaim-field-employee-name`: `page.get_by_label("Employee Name")` (state: state-web-index-php-claim-viewassignclaim)
- `loc-web-index-php-claim-viewassignclaim-field-reference-id`: `page.get_by_label("Reference Id")` (state: state-web-index-php-claim-viewassignclaim)
- `loc-web-index-php-claim-viewassignclaim-button-reset`: `page.get_by_role("button", name="Reset")` (state: state-web-index-php-claim-viewassignclaim)
- `loc-web-index-php-buzz-viewbuzz-heading-buzz`: `page.get_by_text("Buzz", exact=True)` (state: state-web-index-php-buzz-viewbuzz)
- `loc-web-index-php-buzz-viewbuzz-field-what-s-on-your-mind`: `page.get_by_label("What's on your mind?")` (state: state-web-index-php-buzz-viewbuzz)
- `loc-web-index-php-buzz-viewbuzz-button-post`: `page.get_by_role("button", name="Post")` (state: state-web-index-php-buzz-viewbuzz)
- `loc-web-index-php-pim-contactdetails-empnumber-7-heading-address`: `page.get_by_text("Address", exact=True)` (state: state-web-index-php-pim-contactdetails-empnumber-7)
- `loc-web-index-php-pim-contactdetails-empnumber-7-field-street-1`: `page.get_by_label("Street 1")` (state: state-web-index-php-pim-contactdetails-empnumber-7)
- `loc-web-index-php-pim-contactdetails-empnumber-7-field-street-2`: `page.get_by_label("Street 2")` (state: state-web-index-php-pim-contactdetails-empnumber-7)
- `loc-web-index-php-pim-viewemergencycontacts-empnumber-7-heading-assigned-emergency-contacts`: `page.get_by_text("Assigned Emergency Contacts", exact=True)` (state: state-web-index-php-pim-viewemergencycontacts-empnumber-7)
- `loc-web-index-php-pim-viewdependents-empnumber-7-heading-assigned-dependents`: `page.get_by_text("Assigned Dependents", exact=True)` (state: state-web-index-php-pim-viewdependents-empnumber-7)
- `loc-web-index-php-pim-viewimmigration-empnumber-7-heading-assigned-immigration-records`: `page.get_by_text("Assigned Immigration Records", exact=True)` (state: state-web-index-php-pim-viewimmigration-empnumber-7)
- `loc-web-index-php-pim-viewjobdetails-empnumber-7-heading-job-details`: `page.get_by_text("Job Details", exact=True)` (state: state-web-index-php-pim-viewjobdetails-empnumber-7)
- `loc-web-index-php-pim-viewjobdetails-empnumber-7-field-joined-date`: `page.get_by_label("Joined Date")` (state: state-web-index-php-pim-viewjobdetails-empnumber-7)
- `loc-web-index-php-pim-viewsalarylist-empnumber-7-heading-assigned-salary-components`: `page.get_by_text("Assigned Salary Components", exact=True)` (state: state-web-index-php-pim-viewsalarylist-empnumber-7)
- `loc-web-index-php-pim-viewreporttodetails-empnumber-7-heading-report-to`: `page.get_by_text("Report to", exact=True)` (state: state-web-index-php-pim-viewreporttodetails-empnumber-7)
- `loc-web-index-php-pim-viewqualifications-empnumber-7-heading-work-experience`: `page.get_by_text("Work Experience", exact=True)` (state: state-web-index-php-pim-viewqualifications-empnumber-7)
- `loc-web-index-php-pim-viewmemberships-empnumber-7-heading-assigned-memberships`: `page.get_by_text("Assigned Memberships", exact=True)` (state: state-web-index-php-pim-viewmemberships-empnumber-7)
- `loc-web-index-php-auth-login-landing-dashboard`: `page.get_by_text("Dashboard", exact=True)` (state: state-web-index-php-dashboard-index)
- `loc-web-index-php-auth-login-landing-address`: `page.get_by_text("/web/index.php/dashboard/index")` (state: state-web-index-php-dashboard-index)

## Blockers and frontier

- **authentication**: https://opensource-demo.orangehrmlive.com/web/index.php/maintenance/viewMaintenanceModule shows a credential form (session ended or re-authentication gate); not traversed. (`blk-reauthentication`)

**Unvisited branches:** `branch-web-index-php-dashboard-index-maintenance`

**Missing approvals:** —

**Missing requirements:** —

**Locator gaps:** —

**Validation gaps:** `Search, create, edit, and delete journeys require approved test data and explicit approval.`

## Validation

Ran: 2026-09-24T08:38:29.978Z; passed: **true**

## Evidence index

- `ev-01-web-index-php-auth-login-screenshot` (screenshot): screenshots/01-web-index-php-auth-login.png
- `ev-01-web-index-php-auth-login-snapshot` (snapshot): snapshots/01-web-index-php-auth-login.txt
- `ev-02-login-empty-submit-screenshot` (screenshot): screenshots/02-login-empty-submit.png
- `ev-02-login-empty-submit-snapshot` (snapshot): snapshots/02-login-empty-submit.txt
- `ev-03-login-invalid-screenshot` (screenshot): screenshots/03-login-invalid.png
- `ev-03-login-invalid-snapshot` (snapshot): snapshots/03-login-invalid.txt
- `ev-04-web-index-php-dashboard-index-screenshot` (screenshot): screenshots/04-web-index-php-dashboard-index.png
- `ev-04-web-index-php-dashboard-index-snapshot` (snapshot): snapshots/04-web-index-php-dashboard-index.txt
- `ev-05-web-index-php-admin-viewsystemusers-screenshot` (screenshot): screenshots/05-web-index-php-admin-viewsystemusers.png
- `ev-05-web-index-php-admin-viewsystemusers-snapshot` (snapshot): snapshots/05-web-index-php-admin-viewsystemusers.txt
- `ev-06-web-index-php-pim-viewemployeelist-screenshot` (screenshot): screenshots/06-web-index-php-pim-viewemployeelist.png
- `ev-06-web-index-php-pim-viewemployeelist-snapshot` (snapshot): snapshots/06-web-index-php-pim-viewemployeelist.txt
- `ev-07-web-index-php-leave-viewleavelist-screenshot` (screenshot): screenshots/07-web-index-php-leave-viewleavelist.png
- `ev-07-web-index-php-leave-viewleavelist-snapshot` (snapshot): snapshots/07-web-index-php-leave-viewleavelist.txt
- `ev-08-web-index-php-time-viewemployeetimesheet-screenshot` (screenshot): screenshots/08-web-index-php-time-viewemployeetimesheet.png
- `ev-08-web-index-php-time-viewemployeetimesheet-snapshot` (snapshot): snapshots/08-web-index-php-time-viewemployeetimesheet.txt
- `ev-09-web-index-php-recruitment-viewcandidates-screenshot` (screenshot): screenshots/09-web-index-php-recruitment-viewcandidates.png
- `ev-09-web-index-php-recruitment-viewcandidates-snapshot` (snapshot): snapshots/09-web-index-php-recruitment-viewcandidates.txt
- `ev-10-web-index-php-pim-viewpersonaldetails-empnumber-7-screenshot` (screenshot): screenshots/10-web-index-php-pim-viewpersonaldetails-empnumber-7.png
- `ev-10-web-index-php-pim-viewpersonaldetails-empnumber-7-snapshot` (snapshot): snapshots/10-web-index-php-pim-viewpersonaldetails-empnumber-7.txt
- `ev-11-web-index-php-performance-searchevaluateperformancereview-screenshot` (screenshot): screenshots/11-web-index-php-performance-searchevaluateperformancereview.png
- `ev-11-web-index-php-performance-searchevaluateperformancereview-snapshot` (snapshot): snapshots/11-web-index-php-performance-searchevaluateperformancereview.txt
- `ev-12-web-index-php-directory-viewdirectory-screenshot` (screenshot): screenshots/12-web-index-php-directory-viewdirectory.png
- `ev-12-web-index-php-directory-viewdirectory-snapshot` (snapshot): snapshots/12-web-index-php-directory-viewdirectory.txt
- `ev-13-web-index-php-claim-viewassignclaim-screenshot` (screenshot): screenshots/13-web-index-php-claim-viewassignclaim.png
- `ev-13-web-index-php-claim-viewassignclaim-snapshot` (snapshot): snapshots/13-web-index-php-claim-viewassignclaim.txt
- `ev-14-web-index-php-buzz-viewbuzz-screenshot` (screenshot): screenshots/14-web-index-php-buzz-viewbuzz.png
- `ev-14-web-index-php-buzz-viewbuzz-snapshot` (snapshot): snapshots/14-web-index-php-buzz-viewbuzz.txt
- `ev-15-web-index-php-pim-contactdetails-empnumber-7-screenshot` (screenshot): screenshots/15-web-index-php-pim-contactdetails-empnumber-7.png
- `ev-15-web-index-php-pim-contactdetails-empnumber-7-snapshot` (snapshot): snapshots/15-web-index-php-pim-contactdetails-empnumber-7.txt
- `ev-16-web-index-php-pim-viewemergencycontacts-empnumber-7-screenshot` (screenshot): screenshots/16-web-index-php-pim-viewemergencycontacts-empnumber-7.png
- `ev-16-web-index-php-pim-viewemergencycontacts-empnumber-7-snapshot` (snapshot): snapshots/16-web-index-php-pim-viewemergencycontacts-empnumber-7.txt
- `ev-17-web-index-php-pim-viewdependents-empnumber-7-screenshot` (screenshot): screenshots/17-web-index-php-pim-viewdependents-empnumber-7.png
- `ev-17-web-index-php-pim-viewdependents-empnumber-7-snapshot` (snapshot): snapshots/17-web-index-php-pim-viewdependents-empnumber-7.txt
- `ev-18-web-index-php-pim-viewimmigration-empnumber-7-screenshot` (screenshot): screenshots/18-web-index-php-pim-viewimmigration-empnumber-7.png
- `ev-18-web-index-php-pim-viewimmigration-empnumber-7-snapshot` (snapshot): snapshots/18-web-index-php-pim-viewimmigration-empnumber-7.txt
- `ev-19-web-index-php-pim-viewjobdetails-empnumber-7-screenshot` (screenshot): screenshots/19-web-index-php-pim-viewjobdetails-empnumber-7.png
- `ev-19-web-index-php-pim-viewjobdetails-empnumber-7-snapshot` (snapshot): snapshots/19-web-index-php-pim-viewjobdetails-empnumber-7.txt
- `ev-20-web-index-php-pim-viewsalarylist-empnumber-7-screenshot` (screenshot): screenshots/20-web-index-php-pim-viewsalarylist-empnumber-7.png
- `ev-20-web-index-php-pim-viewsalarylist-empnumber-7-snapshot` (snapshot): snapshots/20-web-index-php-pim-viewsalarylist-empnumber-7.txt
- `ev-21-web-index-php-pim-viewreporttodetails-empnumber-7-screenshot` (screenshot): screenshots/21-web-index-php-pim-viewreporttodetails-empnumber-7.png
- `ev-21-web-index-php-pim-viewreporttodetails-empnumber-7-snapshot` (snapshot): snapshots/21-web-index-php-pim-viewreporttodetails-empnumber-7.txt
- `ev-22-web-index-php-pim-viewqualifications-empnumber-7-screenshot` (screenshot): screenshots/22-web-index-php-pim-viewqualifications-empnumber-7.png
- `ev-22-web-index-php-pim-viewqualifications-empnumber-7-snapshot` (snapshot): snapshots/22-web-index-php-pim-viewqualifications-empnumber-7.txt
- `ev-23-web-index-php-pim-viewmemberships-empnumber-7-screenshot` (screenshot): screenshots/23-web-index-php-pim-viewmemberships-empnumber-7.png
- `ev-23-web-index-php-pim-viewmemberships-empnumber-7-snapshot` (snapshot): snapshots/23-web-index-php-pim-viewmemberships-empnumber-7.txt

## Limitations

- Only same-origin links visible from discovered states were traversed.
- Mutating controls, logout links, and destructive actions were excluded.
- Search, create, edit, and other data-changing journeys were not exercised and require approved test data.
