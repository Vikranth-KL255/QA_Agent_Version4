# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Admin

  @positive @smoke
  Scenario: User opens Admin and sees 'User Management'
    Given the user is authenticated
    When the user selects "Admin"
    Then the application displays "User Management"
    And the user sees the "Username" field
    And the user sees the "Employee Name" field
    And the user sees the "Reset" button
