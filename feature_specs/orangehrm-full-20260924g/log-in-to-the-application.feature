# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Log in to the application

  @positive @smoke
  Scenario: User logs in with approved credentials
    Given the user is on the application entry page
    When the user enters the approved username in the "Username" field
    And the user enters the approved test value in the "Password" field
    And the user submits the "Login"
    Then the application displays "Dashboard"
    And the page address contains "/web/index.php/dashboard/index"

  @validation
  Scenario: Login requires credentials
    Given the user is on the application entry page
    When the user submits the "Login"
    Then the application displays "Required"

  @negative
  Scenario: Login rejects an invalid password
    Given the user is on the application entry page
    When the user enters the approved username in the "Username" field
    And the user enters an invalid test value in the "Password" field
    And the user submits the "Login"
    Then the application displays "Invalid credentials"
