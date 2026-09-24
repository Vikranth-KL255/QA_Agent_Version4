# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Dependents

  @positive @smoke
  Scenario: User opens Dependents and sees 'Assigned Dependents'
    Given the user is authenticated
    When the user selects "My Info"
    And the user selects "Dependents"
    Then the application displays "Assigned Dependents"
