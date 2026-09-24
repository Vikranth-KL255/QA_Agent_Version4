# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Claim

  @positive @smoke
  Scenario: User opens Claim and sees 'Employee Claims'
    Given the user is authenticated
    When the user selects "Claim"
    Then the application displays "Employee Claims"
    And the user sees the "Employee Name" field
    And the user sees the "Reference Id" field
    And the user sees the "Reset" button
