# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Immigration

  @positive @smoke
  Scenario: User opens Immigration and sees 'Assigned Immigration Records'
    Given the user is authenticated
    When the user selects "My Info"
    And the user selects "Immigration"
    Then the application displays "Assigned Immigration Records"
