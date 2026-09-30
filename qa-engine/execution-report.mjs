#!/usr/bin/env node

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Shared with gherkin-steps.mjs so a failure screenshot can be found from the Cucumber JSON alone.
export function screenshotName(featureName, scenarioName) {
  const slug = (text) =>
    String(text || "unnamed")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
  return `failure-${slug(featureName)}--${slug(scenarioName)}.png`;
}

function scenarioStatus(steps) {
  const statuses = steps.map((step) => step.result?.status);
  if (statuses.includes("failed")) return "failed";
  if (statuses.some((status) => status === "undefined" || status === "ambiguous")) return "undefined";
  if (statuses.includes("pending")) return "pending";
  if (statuses.length && statuses.every((status) => status === "skipped")) return "skipped";
  return "passed";
}

function formatDuration(nanoseconds) {
  const seconds = nanoseconds / 1e9;
  return seconds >= 60 ? `${Math.floor(seconds / 60)}m ${(seconds % 60).toFixed(1)}s` : `${seconds.toFixed(1)}s`;
}

function firstLine(text) {
  return String(text || "").split(/\r?\n/).find((line) => line.trim())?.trim() || "";
}

export function summarize(cucumberJson) {
  const scenarios = [];
  for (const feature of cucumberJson) {
    for (const element of feature.elements || []) {
      if (element.type && element.type !== "scenario") continue;
      // Hooks appear as hidden steps; count them for status and duration but not as Gherkin steps.
      const allSteps = [...(element.before || []), ...(element.steps || []), ...(element.after || [])];
      const gherkinSteps = (element.steps || []).filter((step) => !step.hidden);
      const failedStep = allSteps.find((step) => step.result?.status === "failed");
      scenarios.push({
        feature: feature.name,
        uri: feature.uri,
        name: element.name,
        tags: (element.tags || []).map((tag) => tag.name),
        status: scenarioStatus(allSteps),
        steps: gherkinSteps.length,
        stepsPassed: gherkinSteps.filter((step) => step.result?.status === "passed").length,
        durationNs: allSteps.reduce((total, step) => total + (step.result?.duration || 0), 0),
        failedStep: failedStep ? `${failedStep.keyword || ""}${failedStep.name || "(hook)"}`.trim() : "",
        error: failedStep ? firstLine(failedStep.result.error_message).replace(/^Error:\s*/, "") : "",
        screenshot: screenshotName(feature.name, element.name),
      });
    }
  }
  const count = (status) => scenarios.filter((scenario) => scenario.status === status).length;
  return {
    scenarios,
    totals: {
      scenarios: scenarios.length,
      passed: count("passed"),
      failed: count("failed"),
      other: scenarios.length - count("passed") - count("failed"),
      steps: scenarios.reduce((total, scenario) => total + scenario.steps, 0),
      stepsPassed: scenarios.reduce((total, scenario) => total + scenario.stepsPassed, 0),
      durationNs: scenarios.reduce((total, scenario) => total + scenario.durationNs, 0),
    },
  };
}

const escapeCell = (text) => String(text).replace(/\|/g, "\\|");

export function renderReport(summary, { runId, url, features, tags, exitCode, runDir }) {
  const { totals, scenarios } = summary;
  const result = totals.failed || totals.other || exitCode ? "FAILED" : "PASSED";
  const lines = [
    "# Execution Report",
    "",
    `Run **${runId}**: **${result}**`,
    "",
    `- Target: ${url}`,
    `- Features: ${features}`,
    `- Tags: ${tags || "(all scenarios)"}`,
    `- Scenarios: ${totals.scenarios} (${totals.passed} passed, ${totals.failed} failed, ${totals.other} other)`,
    `- Gherkin steps: ${totals.steps} (${totals.stepsPassed} passed)`,
    `- Scenario time: ${formatDuration(totals.durationNs)}`,
    "",
  ];

  const failures = scenarios.filter((scenario) => scenario.status !== "passed");
  if (failures.length) {
    lines.push("## Failures", "");
    for (const scenario of failures) {
      lines.push(`### ${scenario.feature}: ${scenario.name}`, "");
      lines.push(`- Status: ${scenario.status}`);
      if (scenario.failedStep) lines.push(`- Failed step: \`${scenario.failedStep}\``);
      if (scenario.error) lines.push(`- Error: ${scenario.error}`);
      if (runDir && existsSync(join(runDir, scenario.screenshot))) {
        lines.push("", `![${scenario.name}](${scenario.screenshot})`);
      }
      lines.push("");
    }
  }

  lines.push("## Scenarios", "", "| Status | Feature | Scenario | Tags | Steps | Time |", "| --- | --- | --- | --- | --- | --- |");
  for (const scenario of scenarios) {
    lines.push(
      `| ${scenario.status} | ${escapeCell(scenario.feature)} | ${escapeCell(scenario.name)} | ${scenario.tags.join(" ")} | ` +
        `${scenario.stepsPassed}/${scenario.steps} | ${formatDuration(scenario.durationNs)} |`
    );
  }
  lines.push("");
  return lines.join("\n");
}

// Reads run.json (written by gherkin-runner.mjs) and cucumber.json from a run directory.
export function writeExecutionReport(runDir) {
  const jsonPath = join(runDir, "cucumber.json");
  if (!existsSync(jsonPath)) throw new Error(`Cucumber JSON was not found: ${jsonPath}`);
  const metaPath = join(runDir, "run.json");
  const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, "utf8")) : {};
  const raw = readFileSync(jsonPath, "utf8").trim();
  const summary = summarize(raw ? JSON.parse(raw) : []);
  const reportPath = join(runDir, "EXECUTION_REPORT.md");
  writeFileSync(
    reportPath,
    renderReport(summary, {
      runId: meta.runId || runDir.split(/[\\/]/).pop(),
      url: meta.url || "(not recorded)",
      features: meta.features || "(not recorded)",
      tags: meta.tags || "",
      exitCode: meta.exitCode || 0,
      runDir,
    })
  );
  return { reportPath, summary };
}

// Re-render a report for an existing run: node qa-engine/execution-report.mjs qa-runs/<run-id>
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const runDir = process.argv[2];
  if (!runDir) {
    console.error("Usage: node qa-engine/execution-report.mjs <qa-runs/run-id>");
    process.exitCode = 1;
  } else {
    console.log(`Execution report: ${writeExecutionReport(resolve(runDir)).reportPath}`);
  }
}
