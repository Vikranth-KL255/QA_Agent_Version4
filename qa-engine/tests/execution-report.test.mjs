import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { renderHtmlReport, renderReport, screenshotName, summarize, writeExecutionReport } from "../execution-report.mjs";

const step = (keyword, name, status, extra = {}) => ({
  keyword,
  name,
  result: { status, duration: 1e9, ...extra },
});

const cucumberJson = [
  {
    name: "Open PIM",
    uri: "feature_specs/demo/open-pim.feature",
    elements: [
      {
        type: "scenario",
        name: "User opens PIM",
        tags: [{ name: "@smoke" }],
        before: [{ hidden: true, keyword: "Before", result: { status: "passed", duration: 2e9 } }],
        steps: [step("Given ", "the user is authenticated", "passed"), step("When ", 'the user selects "PIM"', "passed")],
      },
      {
        type: "scenario",
        name: "User sees | pipes",
        tags: [],
        steps: [
          step("Given ", "the user is authenticated", "passed"),
          step("Then ", 'the application displays "Nope"', "failed", { error_message: "Timed out\n    at stack" }),
          step("And ", "the user sees the button", "skipped"),
        ],
      },
    ],
  },
];

test("screenshotName is deterministic and filesystem safe", () => {
  assert.equal(screenshotName("Open PIM", "User opens 'PIM' / list"), "failure-open-pim--user-opens-pim-list.png");
});

test("summarize counts scenarios, Gherkin steps, and failure details", () => {
  const { totals, scenarios } = summarize(cucumberJson);
  assert.deepEqual(
    { scenarios: totals.scenarios, passed: totals.passed, failed: totals.failed, steps: totals.steps, stepsPassed: totals.stepsPassed },
    { scenarios: 2, passed: 1, failed: 1, steps: 5, stepsPassed: 3 }
  );
  assert.equal(scenarios[0].durationNs, 4e9);
  assert.equal(scenarios[0].stepResults.length, 2);
  assert.deepEqual(
    scenarios[1].stepResults.map(({ text, status }) => ({ text, status })),
    [
      { text: "the user is authenticated", status: "passed" },
      { text: 'the application displays "Nope"', status: "failed" },
      { text: "the user sees the button", status: "skipped" },
    ]
  );
  assert.equal(scenarios[1].failedStep, 'Then the application displays "Nope"');
  assert.equal(scenarios[1].error, "Timed out");
});

test("renderReport lists failures first and escapes table cells", () => {
  const report = renderReport(summarize(cucumberJson), { runId: "r1", url: "https://example.test/", features: "f", tags: "", exitCode: 1 });
  assert.match(report, /^# Application - Execution Report/m);
  assert.match(report, /\*\*failed\*\* - Then the application displays "Nope"/);
  assert.match(report, /Run \*\*r1\*\*: \*\*FAILED\*\*/);
  assert.ok(report.indexOf("## Failures") < report.indexOf("## Scenarios"));
  assert.match(report, /User sees \\\| pipes/);
});

test("renderHtmlReport includes interactive results and escapes untrusted text", () => {
  const report = renderHtmlReport(summarize(cucumberJson), {
    runId: "demo-run",
    applicationName: "OrangeHRM Demo",
    url: '<script>alert("x")</script>',
    features: "features",
    tags: "",
    exitCode: 1,
  });
  assert.match(report, /<title>OrangeHRM Demo · Execution Report<\/title>/);
  assert.match(report, /<h1>OrangeHRM Demo<\/h1>/);
  assert.match(report, /id="scenario-search"/);
  assert.match(report, /id="report-data" type="application\/json"/);
  assert.match(report, /scenario\.stepResults\.flatMap/);
  assert.match(report, /data-page="next"/);
  assert.match(report, /id="feature-filter"/);
  assert.match(report, /id="tag-filter"/);
  assert.match(report, /id="print-report"/);
  assert.match(report, /the user is authenticated/);
  assert.match(report, /class="step-row step-' \+ stepStatus/);
  assert.match(report, /stepStatus = \['passed', 'failed'\]/);
  assert.match(report, /--report-ink: #173b32/);
  assert.match(report, /font-family: Georgia, "Times New Roman", serif/);
  assert.match(report, /border-radius: 18px/);
  assert.match(report, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
  assert.doesNotMatch(report, /<script>alert\(/);
  assert.match(report, /User sees \| pipes/);
});

test("renderHtmlReport embeds full results but renders only a paginated slice", () => {
  const scenarios = Array.from({ length: 125 }, (_, index) => ({
    feature: `Feature ${Math.floor(index / 5)}`,
    name: `Scenario ${index}`,
    tags: index % 2 ? ["@smoke"] : ["@regression"],
    status: index % 10 === 0 ? "failed" : "passed",
    steps: 1,
    stepResults: [{ keyword: "Then", text: `result ${index}`, status: "passed", durationNs: 1e9, error: "" }],
    stepsPassed: 1,
    durationNs: index * 1e9,
    failedStep: index % 10 === 0 ? "Then expected result" : "",
    error: "",
    screenshot: `failure-${index}.png`,
  }));
  const report = renderHtmlReport({
    scenarios,
    totals: { scenarios: 125, passed: 112, failed: 13, other: 0, steps: 125, stepsPassed: 125, durationNs: 1e9 },
  }, {
    runId: "large-run",
    applicationName: "Example",
    url: "https://example.test/",
    features: "features",
    tags: "",
    exitCode: 1,
    elapsedNs: 10e9,
  });

  assert.match(report, /Scenario 124/);
  assert.match(report, /indicator\.textContent = 'Page ' \+ currentPage/);
  assert.match(report, /visibleScenarios\.slice\(start, start \+ size\)/);
  assert.match(report, /printAll \? Math\.max\(1, scenarios\.length\)/);
  assert.doesNotMatch(report, /<strong>Scenario 124<\/strong>/);
  assert.match(report, /Elapsed run time/);
  assert.match(report, /Print complete report/);
});

test("writeExecutionReport writes Markdown and browser reports with existing screenshots", () => {
  const dir = mkdtempSync(join(tmpdir(), "qa-report-"));
  try {
    writeFileSync(join(dir, "cucumber.json"), JSON.stringify(cucumberJson));
    writeFileSync(join(dir, "run.json"), JSON.stringify({
      runId: "demo-run",
      applicationName: "Example App",
      url: "https://example.test/",
      features: "f",
      exitCode: 1,
      selfHealingEnabled: true,
      selfHealingMode: "safe-auto",
      selfHealingMinConfidence: 0.72,
      startedAt: "2026-01-01T00:00:00.000Z",
      finishedAt: "2026-01-01T00:00:05.000Z",
    }));
    const healingDir = join(dir, "self-healing");
    mkdirSync(healingDir);
    writeFileSync(join(healingDir, "decision-1.json"), JSON.stringify({
      status: "applied",
      mode: "safe-auto",
      scenario: "User opens PIM",
      step: 'select control "PIM"',
      reason: "primary locator found no visible enabled element",
      confidence: 0.91,
      executionResult: "scenario-passed",
      originalLocator: { type: "role", expression: 'getByRole("button", { name: "PIM", exact: true })' },
      replacementLocator: { type: "text", expression: 'getByText("PIM", { exact: true })' },
      scoreFactors: { role: true, accessibleName: true, text: true, visible: true, unique: true },
      url: "https://example.test/pim",
      pageTitle: "PIM",
      domSnapshot: join(healingDir, "decision-1.dom.txt"),
      screenshot: join(healingDir, "decision-1.png"),
      trace: join(healingDir, "decision-1.trace.zip"),
      proposalPath: join(healingDir, "decision-1.json"),
      candidates: [{
        strategy: "text",
        count: 1,
        candidates: [{ description: "PIM", score: 0.91, factors: { role: true, accessibleName: true, text: true, visible: true, unique: true } }],
      }],
    }, null, 2));
    writeFileSync(join(dir, screenshotName("Open PIM", "User sees | pipes")), "");
    const { reportPath, htmlPath } = writeExecutionReport(dir);
    const report = readFileSync(reportPath, "utf8");
    const htmlReport = readFileSync(htmlPath, "utf8");
    assert.match(report, /Run \*\*demo-run\*\*/);
    assert.match(report, /# Example App - Execution Report/);
    assert.match(report, /!\[User sees \| pipes\]\(failure-open-pim--user-sees-pipes\.png\)/);
    assert.match(report, /Elapsed run time: 5\.0s/);
    assert.match(report, /Self-healing: safe-auto \(1 decision; minimum confidence 0\.72\)/);
    assert.match(report, /original: getByRole.*replacement: getByText/);
    assert.match(htmlReport, /Run demo-run/);
    assert.match(htmlReport, /<h1>Example App<\/h1>/);
    assert.match(htmlReport, /"hasScreenshot":true/);
    assert.match(htmlReport, /failure-open-pim--user-sees-pipes\.png/);
    assert.match(htmlReport, /<dt>Elapsed run time<\/dt><dd>5\.0s<\/dd>/);
    assert.match(htmlReport, /<h2 id="self-healing-heading">Self-Healing Decision<\/h2>/);
    assert.match(htmlReport, /Original locator/);
    assert.match(htmlReport, /matched factors: role, accessibleName, text, visible, unique/);
    assert.match(htmlReport, /decision-1\.trace\.zip/);
    assert.match(htmlReport, /the user sees the button/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
