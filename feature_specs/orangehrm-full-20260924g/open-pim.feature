# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open PIM

  @positive @smoke
  Scenario: User opens PIM and sees 'Employee Information'
    Given the user is authenticated
    When the user selects "PIM"
    Then the application displays "Employee Information"
    And the user sees the "Employee Name" field
    And the user sees the "Employee Id" field
    And the user sees the "Reset" button
