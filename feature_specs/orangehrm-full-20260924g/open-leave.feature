# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Leave

  @positive @smoke
  Scenario: User opens Leave and sees 'Leave List'
    Given the user is authenticated
    When the user selects "Leave"
    Then the application displays "Leave List"
    And the user sees the "From Date" field
    And the user sees the "To Date" field
    And the user sees the "Reset" button
