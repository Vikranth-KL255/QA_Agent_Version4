import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
  assert.equal(scenarios[1].failedStep, 'Then the application displays "Nope"');
  assert.equal(scenarios[1].error, "Timed out");
});

test("renderReport lists failures first and escapes table cells", () => {
  const report = renderReport(summarize(cucumberJson), { runId: "r1", url: "https://example.test/", features: "f", tags: "", exitCode: 1 });
  assert.match(report, /Run \*\*r1\*\*: \*\*FAILED\*\*/);
  assert.ok(report.indexOf("## Failures") < report.indexOf("## Scenarios"));
  assert.match(report, /User sees \\\| pipes/);
});

test("renderHtmlReport includes interactive results and escapes untrusted text", () => {
  const report = renderHtmlReport(summarize(cucumberJson), {
    runId: "demo-run",
    url: '<script>alert("x")</script>',
    features: "features",
    tags: "",
    exitCode: 1,
  });
  assert.match(report, /<title>Execution Report · demo-run<\/title>/);
  assert.match(report, /id="scenario-search"/);
  assert.match(report, /data-status="failed"/);
  assert.match(report, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
  assert.doesNotMatch(report, /<script>alert\(/);
  assert.match(report, /User sees \| pipes/);
});

test("writeExecutionReport writes Markdown and browser reports with existing screenshots", () => {
  const dir = mkdtempSync(join(tmpdir(), "qa-report-"));
  try {
    writeFileSync(join(dir, "cucumber.json"), JSON.stringify(cucumberJson));
    writeFileSync(join(dir, "run.json"), JSON.stringify({ runId: "demo-run", url: "https://example.test/", features: "f", exitCode: 1 }));
    writeFileSync(join(dir, screenshotName("Open PIM", "User sees | pipes")), "");
    const { reportPath, htmlPath } = writeExecutionReport(dir);
    const report = readFileSync(reportPath, "utf8");
    const htmlReport = readFileSync(htmlPath, "utf8");
    assert.match(report, /Run \*\*demo-run\*\*/);
    assert.match(report, /!\[User sees \| pipes\]\(failure-open-pim--user-sees-pipes\.png\)/);
    assert.match(htmlReport, /Run demo-run/);
    assert.match(htmlReport, /src="failure-open-pim--user-sees-pipes\.png"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
