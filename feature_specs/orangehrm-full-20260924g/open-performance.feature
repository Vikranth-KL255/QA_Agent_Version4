# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Performance

  @positive @smoke
  Scenario: User opens Performance and sees 'Manage Reviews'
    Given the user is authenticated
    When the user selects "Performance"
    Then the application displays "Manage Reviews"
    And the user sees the "Employee Name" field
    And the user sees the "From Date" field
    And the user sees the "Reset" button
