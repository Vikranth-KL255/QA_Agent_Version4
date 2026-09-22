# Provenance: discoveryRun=run-fictional-001 source=fixtures/fictional-discovery.json
@domain_example
Feature: Authenticated user views dashboard

  @positive @smoke
  Scenario: View dashboard after login
    Given the user is authenticated
    Then the user sees "Welcome"
