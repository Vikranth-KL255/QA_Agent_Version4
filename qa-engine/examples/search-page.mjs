import { SelfHealingLocatorService } from "../self-healing.mjs";

export class SearchPage {
  constructor(page, selfHealingService) {
    this.page = page;
    this.selfHealingService = selfHealingService;
  }

  async searchField(scenarioName) {
    return this.selfHealingService.resolve({
      page: this.page,
      primary: this.page.getByLabel("Search", { exact: true }),
      primaryType: "label",
      primaryExpression: 'getByLabel("Search", { exact: true })',
      expected: { name: "Search", role: "textbox" },
      kind: "field",
      step: 'enter query in field "Search"',
      scenario: scenarioName,
      actionType: "fill",
      timeout: 20000,
    });
  }

  async search(query, scenarioName) {
    const { locator, decision } = await this.searchField(scenarioName);
    await locator.fill(query);
    await this.page.getByText("Search results", { exact: true }).waitFor({ state: "visible" });
    return decision;
  }
}

export function createSearchPage(page, { mode = "safe-auto", minConfidence = 0.72, runDir = "qa-runs" } = {}) {
  return new SearchPage(page, new SelfHealingLocatorService({ mode, minConfidence, runDir }));
}
