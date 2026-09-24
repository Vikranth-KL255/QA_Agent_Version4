# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Memberships

  @positive @smoke
  Scenario: User opens Memberships and sees 'Assigned Memberships'
    Given the user is authenticated
    When the user selects "My Info"
    And the user selects "Memberships"
    Then the application displays "Assigned Memberships"
