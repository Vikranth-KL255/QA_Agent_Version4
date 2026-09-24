# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Recruitment

  @positive @smoke
  Scenario: User opens Recruitment and sees 'Candidates'
    Given the user is authenticated
    When the user selects "Recruitment"
    Then the application displays "Candidates"
    And the user sees the "Candidate Name" field
    And the user sees the "Keywords" field
    And the user sees the "Reset" button
