# Provenance: discoveryRun=orangehrm-full-discovery-20260924g source=E:\Kovan\QA_Agent_Version_PLMCP_R_P\QA_Agent_Version4\workflow-discovery-runs\orangehrm-full-discovery-20260924g\discovery.json
@domain_opensource-demo
Feature: Open Emergency Contacts

  @positive @smoke
  Scenario: User opens Emergency Contacts and sees 'Assigned Emergency Contacts'
    Given the user is authenticated
    When the user selects "My Info"
    And the user selects "Emergency Contacts"
    Then the application displays "Assigned Emergency Contacts"
