# Universal QA Agent Design

The framework is designed around browser behavior, not an application vendor
or frontend framework.

## Universal core

- Runtime application URL and workflow scope
- Playwright MCP browser control
- Accessibility and DOM observations
- Evidence-linked workflow states and actions
- Locator verification and approval gates
- Discovery JSON and Markdown handoff
- Gherkin generation and verification
- Playwright/Cucumber execution and reports

## Optional adapters

Adapters may add guidance for React, Angular, Vue, Appian, server-rendered
pages, or another detected platform. An adapter can suggest locator strategies
and explain UI quirks, but it must not change the common output schema or skip
approval and evidence rules.

## Runtime flow

```text
URL + role + scope
  -> MCP browser discovery
  -> universal discovery.json
  -> Gherkin feature specifications
  -> reviewed Playwright step execution
  -> coverage and test report
```

The framework cannot infer business meaning, credentials, or approval for
mutating actions. Those inputs remain explicit so the same engine can be used
against different applications without silently making unsafe assumptions.