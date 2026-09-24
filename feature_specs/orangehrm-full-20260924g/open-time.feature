# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Time

  @positive @smoke
  Scenario: User opens Time and sees 'Timesheets'
    Given the user is authenticated
    When the user selects "Time"
    Then the application displays "Timesheets"
    And the user sees the "Employee Name" field
    And the user sees the "View" button
