# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: View Dashboard after login

  @positive @smoke
  Scenario: User lands on Dashboard and sees 'Dashboard'
    Given the user is authenticated
    Then the application displays "Dashboard"
