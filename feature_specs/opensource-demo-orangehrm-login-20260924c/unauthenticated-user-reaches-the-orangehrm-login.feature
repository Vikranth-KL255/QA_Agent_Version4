# Provenance: discoveryRun=orangehrm-login-20260923 source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-login-20260923\discovery.json
@domain_opensource-demo
Feature: Authenticated user reaches the OrangeHRM dashboard

  @smoke
  Scenario: Admin logs in and reaches the PIM employee list
    Given the user is authenticated
    Then the application displays "Dashboard"
    When the user selects "PIM"
    Then the application displays "Employee List"
