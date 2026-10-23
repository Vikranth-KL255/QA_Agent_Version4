@manual
Feature: Safe runtime locator repair
  Scenario: Preserve the search workflow when the search field DOM locator changes
    Given the user is on the application entry page
    When the user enters "approved sample query" in the "Search" field
    Then the user sees "Search results"
