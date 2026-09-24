# Provenance: discoveryRun=orangehrm-login-20260923 source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-login-20260923\discovery.json
@domain_opensource-demo
Feature: Unauthenticated user reaches the OrangeHRM login screen

  @smoke
  Scenario: View the OrangeHRM login screen
    Then the user sees "Login"
