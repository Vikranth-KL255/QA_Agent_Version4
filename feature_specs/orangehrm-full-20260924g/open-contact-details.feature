# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Contact Details

  @positive @smoke
  Scenario: User opens Contact Details and sees 'Address'
    Given the user is authenticated
    When the user selects "My Info"
    And the user selects "Contact Details"
    Then the application displays "Address"
    And the user sees the "Street 1" field
    And the user sees the "Street 2" field
