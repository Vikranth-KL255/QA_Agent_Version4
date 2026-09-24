# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open My Info

  @positive @smoke
  Scenario: User opens My Info and sees 'Personal Details'
    Given the user is authenticated
    When the user selects "My Info"
    Then the application displays "Personal Details"
    And the user sees the "Employee Full Name" field
    And the user sees the "Employee Id" field
