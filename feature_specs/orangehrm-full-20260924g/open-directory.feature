# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Directory

  @positive @smoke
  Scenario: User opens Directory and sees 'Directory'
    Given the user is authenticated
    When the user selects "Directory"
    Then the application displays "Directory"
    And the user sees the "Employee Name" field
    And the user sees the "Reset" button
