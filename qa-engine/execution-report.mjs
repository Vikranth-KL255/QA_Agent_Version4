#!/usr/bin/env node

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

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

export function resolveApplicationName(url) {
  if (!url) return "Application";
  let target;
  try {
    target = new URL(url);
  } catch {
    return "Application";
  }

  for (const configPath of [join(projectRoot, "project-config", "qa.config.json"), join(projectRoot, "qa.config.local.json")]) {
    if (!existsSync(configPath)) continue;
    try {
      const config = JSON.parse(readFileSync(configPath, "utf8"));
      const configuredUrl = config.application?.url;
      const name = String(config.application?.name || "").trim();
      if (configuredUrl && name && new URL(configuredUrl).origin === target.origin) return name;
    } catch {
      // An invalid optional config should not prevent report generation.
    }
  }

  return target.hostname.replace(/^www\./, "");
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
        stepResults: gherkinSteps.map((step) => ({
          keyword: String(step.keyword || "").trim(),
          text: step.name || "Undefined step",
          status: step.result?.status || "unknown",
          durationNs: step.result?.duration || 0,
          error: firstLine(step.result?.error_message).replace(/^Error:\s*/, ""),
        })),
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
const escapeHtml = (text) =>
  String(text ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

export function renderReport(summary, { applicationName, runId, url, features, tags, exitCode, runDir }) {
  const { totals, scenarios } = summary;
  const result = totals.failed || totals.other || exitCode ? "FAILED" : "PASSED";
  const lines = [
    `# ${applicationName || "Application"} - Execution Report`,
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
  lines.push("", "## Scenario Steps", "");
  for (const scenario of scenarios) {
    lines.push(`### ${escapeCell(scenario.feature)} - ${escapeCell(scenario.name)}`, "", `**Result:** ${scenario.status}`, "");
    for (const [index, step] of (scenario.stepResults || []).entries()) {
      const duration = formatDuration(step.durationNs);
      lines.push(`${index + 1}. **${step.status}** - ${step.keyword} ${escapeCell(step.text)} (${duration})`);
      if (step.error) lines.push(`   - Error: ${escapeCell(step.error)}`);
    }
    lines.push("");
  }
  lines.push("");
  return lines.join("\n");
}

export function renderHtmlReport(summary, { applicationName, runId, url, features, tags, exitCode, runDir, finishedAt }) {
  const { totals, scenarios } = summary;
  const result = totals.failed || totals.other || exitCode ? "FAILED" : "PASSED";
  const passRate = totals.scenarios ? Math.round((totals.passed / totals.scenarios) * 100) : 0;
  const statusRank = { failed: 0, undefined: 1, pending: 1, skipped: 1, passed: 2 };
  const orderedScenarios = [...scenarios].sort(
    (left, right) => (statusRank[left.status] ?? 1) - (statusRank[right.status] ?? 1)
  );
  const renderScenario = (scenario) => {
    const status = ["passed", "failed"].includes(scenario.status) ? scenario.status : "other";
    const searchText = [scenario.feature, scenario.name, ...scenario.tags, scenario.failedStep, scenario.error]
      .join(" ")
      .toLowerCase();
    const tagsMarkup = scenario.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("");
    const screenshot = runDir && existsSync(join(runDir, scenario.screenshot))
      ? `<figure class="evidence"><img src="${escapeHtml(scenario.screenshot)}" alt="Failure evidence for ${escapeHtml(scenario.name)}"><figcaption>Failure screenshot</figcaption></figure>`
      : "";
    const failureDetails = scenario.status === "passed"
      ? ""
      : `<div class="failure-details">
          ${scenario.failedStep ? `<p><strong>Failed step</strong><br>${escapeHtml(scenario.failedStep)}</p>` : ""}
          ${scenario.error ? `<p><strong>Error</strong></p><pre>${escapeHtml(scenario.error)}</pre>` : ""}
        </div>`;
    const stepRows = (scenario.stepResults || []).map((step, index) => {
      const stepStatus = ["passed", "failed"].includes(step.status) ? step.status : "other";
      return `<li class="step-row step-${stepStatus}">
        <span class="step-index">${index + 1}</span>
        <span class="step-description"><strong>${escapeHtml(step.keyword)}</strong> ${escapeHtml(step.text)}${step.error ? `<small class="step-error">${escapeHtml(step.error)}</small>` : ""}</span>
        <span class="step-status status-${stepStatus}">${escapeHtml(step.status)}</span>
        <span class="step-duration">${formatDuration(step.durationNs)}</span>
      </li>`;
    }).join("");

    return `<details class="scenario" data-status="${status}" data-search="${escapeHtml(searchText)}">
      <summary>
        <span class="status-badge status-${status}">${escapeHtml(scenario.status)}</span>
        <span class="scenario-title"><strong>${escapeHtml(scenario.name)}</strong><small>${escapeHtml(scenario.feature)}</small></span>
        <span class="scenario-metrics">${scenario.stepsPassed}/${scenario.steps} steps <span aria-hidden="true">·</span> ${formatDuration(scenario.durationNs)}</span>
        <span class="chevron" aria-hidden="true">+</span>
      </summary>
      <div class="scenario-content">
        <div class="detail-grid">
          <div><span>Feature</span><strong>${escapeHtml(scenario.feature)}</strong></div>
          <div><span>Step results</span><strong>${scenario.stepsPassed} of ${scenario.steps} passed</strong></div>
          <div><span>Duration</span><strong>${formatDuration(scenario.durationNs)}</strong></div>
          <div><span>Tags</span><strong>${tagsMarkup || "None"}</strong></div>
        </div>
        <h4 class="steps-heading">Test steps <span>${scenario.stepResults?.length || 0}</span></h4>
        <ol class="step-list">${stepRows || '<li class="no-steps">No Gherkin steps were recorded.</li>'}</ol>
        ${failureDetails}
        ${screenshot}
      </div>
    </details>`;
  };
  const featureGroups = new Map();
  for (const scenario of orderedScenarios) {
    if (!featureGroups.has(scenario.feature)) featureGroups.set(scenario.feature, []);
    featureGroups.get(scenario.feature).push(scenario);
  }
  const scenarioGroups = [...featureGroups].map(([feature, items]) => {
    const passed = items.filter((scenario) => scenario.status === "passed").length;
    const failed = items.filter((scenario) => scenario.status === "failed").length;
    return `<section class="feature-group" data-feature-group>
      <header class="feature-heading"><h3>${escapeHtml(feature)}</h3><span>${items.length} scenarios · ${passed} passed · ${failed} failed</span></header>
      <div class="feature-scenarios">${items.map(renderScenario).join("\n")}</div>
    </section>`;
  }).join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escapeHtml(applicationName || "Application")} · Execution Report</title>
  <style>
    :root { font-family: "Segoe UI", Aptos, sans-serif; color: #202e2a; background: #f3f6f4; font-synthesis: none; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; }
    button, input, select { font: inherit; }
    .page { width: min(1120px, 100% - 40px); margin: 0 auto; padding: 38px 0 64px; }
    .topline { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 22px; color: #5f706a; font-size: 13px; }
    .brand { display: flex; align-items: center; gap: 10px; color: #1e4f43; font-weight: 700; }
    .brand-mark { width: 12px; height: 12px; border-radius: 3px; background: #24856f; }
    .run-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 26px; border-bottom: 1px solid #dce5e0; }
    h1 { margin: 0; font-size: 30px; line-height: 1.2; }
    .run-id { margin: 7px 0 0; color: #62716c; font-size: 14px; overflow-wrap: anywhere; }
    .verdict { flex: none; display: inline-flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 5px; font-size: 13px; font-weight: 750; letter-spacing: .04em; }
    .verdict-passed { color: #176148; background: #dff2e9; }
    .verdict-failed { color: #8f3328; background: #fbe8e3; }
    .meta { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 28px; padding: 20px 0 24px; }
    .meta div, .detail-grid div { min-width: 0; }
    .meta dt, .detail-grid span { margin-bottom: 5px; color: #71807a; font-size: 11px; font-weight: 700; text-transform: uppercase; }
    .meta dd { margin: 0; color: #293b35; font-size: 13px; overflow-wrap: anywhere; }
    .stats { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; margin: 0 0 30px; }
    .stat { min-height: 94px; padding: 15px 16px; border: 1px solid #dde6e1; border-radius: 6px; background: #fff; }
    .stat-label { display: block; color: #65756e; font-size: 12px; }
    .stat-value { display: block; margin-top: 8px; font-size: 25px; font-weight: 730; line-height: 1; }
    .stat-passed .stat-value { color: #197252; }
    .stat-failed .stat-value { color: #b43f32; }
    .section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; margin-bottom: 14px; }
    h2 { margin: 0; font-size: 19px; }
    #visible-count { color: #71807a; font-size: 13px; }
    .toolbar { display: flex; gap: 10px; margin-bottom: 12px; }
    .toolbar input, .toolbar select, .toolbar button { min-height: 42px; border: 1px solid #cbd8d1; border-radius: 5px; background: #fff; color: #263a33; }
    .toolbar input { flex: 1; min-width: 100px; padding: 0 12px; }
    .toolbar select { width: 150px; padding: 0 10px; }
    .toolbar button { padding: 0 14px; cursor: pointer; }
    .toolbar input:focus, .toolbar select:focus, .toolbar button:focus-visible, summary:focus-visible { outline: 3px solid #83c9b5; outline-offset: 2px; }
    .scenario-list { display: grid; gap: 8px; }
    .feature-group { margin: 0 0 22px; }
    .feature-heading { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin: 0 0 9px; }
    .feature-heading h3 { margin: 0; font-size: 15px; overflow-wrap: anywhere; }
    .feature-heading span { color: #71807a; font-size: 12px; white-space: nowrap; }
    .feature-scenarios { display: grid; gap: 8px; }
    .scenario { border: 1px solid #dce5e0; border-radius: 6px; background: #fff; }
    .scenario[hidden] { display: none; }
    .scenario summary { display: grid; grid-template-columns: 92px minmax(0, 1fr) auto 20px; align-items: center; gap: 14px; min-height: 68px; padding: 12px 16px; cursor: pointer; list-style: none; }
    .scenario summary::-webkit-details-marker { display: none; }
    .status-badge { justify-self: start; padding: 5px 8px; border-radius: 4px; font-size: 11px; font-weight: 750; text-transform: uppercase; }
    .status-passed { color: #176148; background: #e2f4eb; }
    .status-failed { color: #963a2f; background: #fbe9e5; }
    .status-other { color: #765a16; background: #fbf1d4; }
    .scenario-title { min-width: 0; }
    .scenario-title strong, .scenario-title small { display: block; overflow-wrap: anywhere; }
    .scenario-title strong { font-size: 14px; }
    .scenario-title small { margin-top: 4px; color: #71807a; font-size: 12px; }
    .scenario-metrics { color: #5c6d66; font-size: 12px; white-space: nowrap; }
    .chevron { color: #65756e; font-size: 19px; text-align: center; }
    .scenario[open] .chevron { transform: rotate(45deg); }
    .scenario-content { padding: 0 18px 18px; border-top: 1px solid #edf1ee; }
    .steps-heading { display: flex; align-items: center; gap: 8px; margin: 4px 0 10px; font-size: 14px; }
    .steps-heading span { color: #71807a; font-size: 12px; font-weight: 500; }
    .step-list { display: grid; gap: 6px; margin: 0; padding: 0; list-style: none; }
    .step-row { display: grid; grid-template-columns: 28px minmax(0, 1fr) 78px 55px; align-items: start; gap: 10px; padding: 10px; border: 1px solid #e5ece8; border-radius: 4px; background: #fbfcfb; font-size: 12px; }
    .step-index { color: #71807a; text-align: center; }
    .step-description { min-width: 0; line-height: 1.5; overflow-wrap: anywhere; }
    .step-description strong { color: #4e625a; }
    .step-status { justify-self: start; padding: 3px 6px; border-radius: 3px; font-size: 10px; font-weight: 700; text-transform: uppercase; }
    .step-duration { color: #71807a; text-align: right; white-space: nowrap; }
    .step-error { display: block; margin-top: 5px; color: #983b30; }
    .step-failed { border-color: #efc6bf; background: #fff8f6; }
    .step-other { background: #fffcf3; }
    .no-steps { padding: 12px; color: #71807a; }
    .detail-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; padding: 16px 0; }
    .detail-grid span, .detail-grid strong { display: block; }
    .detail-grid strong { color: #34463f; font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
    .tag { display: inline-block; margin: 2px 4px 2px 0; padding: 3px 6px; border-radius: 3px; background: #edf3f0; font-size: 11px; }
    .failure-details { margin-top: 10px; padding: 12px 14px; border-left: 3px solid #cf6556; background: #fff8f6; font-size: 13px; overflow-wrap: anywhere; }
    .failure-details p { margin: 4px 0 10px; }
    .failure-details pre { margin: 6px 0 0; white-space: pre-wrap; font: inherit; }
    .evidence { margin: 16px 0 0; }
    .evidence img { display: block; max-width: 100%; height: auto; border: 1px solid #dce5e0; border-radius: 4px; }
    .evidence figcaption { margin-top: 6px; color: #71807a; font-size: 12px; }
    .empty-state { padding: 30px; border: 1px dashed #cbd8d1; border-radius: 6px; color: #65756e; text-align: center; }
    .empty-state[hidden] { display: none; }
    @media (max-width: 760px) { .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); } .meta { grid-template-columns: repeat(2, minmax(0, 1fr)); } .scenario summary { grid-template-columns: 80px minmax(0, 1fr) 20px; gap: 10px; } .scenario-metrics { grid-column: 2; grid-row: 2; } .chevron { grid-column: 3; grid-row: 1 / span 2; } .detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 480px) { .page { width: calc(100% - 28px); padding-top: 22px; } .topline { align-items: flex-start; } .topline > span { text-align: right; } .run-head { align-items: flex-start; flex-direction: column; gap: 12px; } h1 { font-size: 25px; } .toolbar { flex-wrap: wrap; } .toolbar input { flex-basis: 100%; } .toolbar select { flex: 1; } .meta { gap: 14px; } .scenario summary { padding: 11px; } }
    @media print { :root { background: #fff; } .page { width: 100%; padding: 0; } .toolbar { display: none; } .scenario { break-inside: avoid; } .scenario:not([open]) > .scenario-content { display: block; } }
  </style>
</head>
<body>
  <main class="page">
    <div class="topline"><span class="brand"><span class="brand-mark"></span>QA AUTOMATION</span><span>Execution report</span></div>
    <header class="run-head">
      <div><h1>${escapeHtml(applicationName || "Application")}</h1><p class="run-id">Execution report · Run ${escapeHtml(runId)}</p></div>
      <span class="verdict verdict-${result.toLowerCase()}">${result}</span>
    </header>
    <dl class="meta">
      <div><dt>Application URL</dt><dd>${escapeHtml(url)}</dd></div>
      <div><dt>Feature source</dt><dd>${escapeHtml(features)}</dd></div>
      <div><dt>Tag filter</dt><dd>${escapeHtml(tags || "All scenarios")}</dd></div>
      <div><dt>Finished</dt><dd>${escapeHtml(finishedAt || "Not recorded")}</dd></div>
      <div><dt>Scenario duration</dt><dd>${formatDuration(totals.durationNs)}</dd></div>
      <div><dt>Pass rate</dt><dd>${passRate}%</dd></div>
    </dl>
    <section class="stats" aria-label="Execution summary">
      <div class="stat"><span class="stat-label">Scenarios</span><strong class="stat-value">${totals.scenarios}</strong></div>
      <div class="stat stat-passed"><span class="stat-label">Passed</span><strong class="stat-value">${totals.passed}</strong></div>
      <div class="stat stat-failed"><span class="stat-label">Failed</span><strong class="stat-value">${totals.failed}</strong></div>
      <div class="stat"><span class="stat-label">Other</span><strong class="stat-value">${totals.other}</strong></div>
      <div class="stat"><span class="stat-label">Steps passed</span><strong class="stat-value">${totals.stepsPassed}<small> / ${totals.steps}</small></strong></div>
    </section>
    <section aria-labelledby="scenario-heading">
      <div class="section-head"><h2 id="scenario-heading">Scenario results</h2><span id="visible-count">Showing ${scenarios.length} scenarios</span></div>
      <div class="toolbar">
        <input id="scenario-search" type="search" placeholder="Search scenarios, features, or tags" aria-label="Search scenarios">
        <select id="status-filter" aria-label="Filter by result"><option value="all">All results</option><option value="failed">Failed</option><option value="other">Other</option><option value="passed">Passed</option></select>
        <button id="clear-filters" type="button">Clear filters</button>
      </div>
      <div id="scenario-list">${scenarioGroups}</div>
      <p class="empty-state" id="empty-state" hidden>No scenarios match these filters.</p>
    </section>
  </main>
  <script>
    const search = document.querySelector('#scenario-search');
    const filter = document.querySelector('#status-filter');
    const cards = [...document.querySelectorAll('.scenario')];
    const groups = [...document.querySelectorAll('[data-feature-group]')];
    const count = document.querySelector('#visible-count');
    const empty = document.querySelector('#empty-state');
    function applyFilters() {
      const query = search.value.trim().toLowerCase();
      const selected = filter.value;
      let visible = 0;
      for (const card of cards) {
        const matchesText = card.dataset.search.includes(query);
        const matchesStatus = selected === 'all' || card.dataset.status === selected;
        card.hidden = !(matchesText && matchesStatus);
        if (!card.hidden) visible += 1;
      }
      for (const group of groups) {
        group.hidden = !group.querySelector('.scenario:not([hidden])');
      }
      count.textContent = 'Showing ' + visible + ' of ' + cards.length + ' scenarios';
      empty.hidden = visible !== 0;
    }
    search.addEventListener('input', applyFilters);
    filter.addEventListener('change', applyFilters);
    document.querySelector('#clear-filters').addEventListener('click', () => {
      search.value = '';
      filter.value = 'all';
      applyFilters();
      search.focus();
    });
  </script>
</body>
</html>`;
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
  const reportOptions = {
    applicationName: meta.applicationName || resolveApplicationName(meta.url || ""),
    runId: meta.runId || runDir.split(/[\\/]/).pop(),
    url: meta.url || "(not recorded)",
    features: meta.features || "(not recorded)",
    tags: meta.tags || "",
    exitCode: meta.exitCode || 0,
    runDir,
    finishedAt: meta.finishedAt || "",
  };
  const htmlPath = join(runDir, "EXECUTION_REPORT.html");
  writeFileSync(reportPath, renderReport(summary, reportOptions));
  writeFileSync(htmlPath, renderHtmlReport(summary, reportOptions));
  return { reportPath, htmlPath, summary };
}

// Re-render a report for an existing run: node qa-engine/execution-report.mjs qa-runs/<run-id>
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const runDir = process.argv[2];
  if (!runDir) {
    console.error("Usage: node qa-engine/execution-report.mjs <qa-runs/run-id>");
    process.exitCode = 1;
  } else {
    const reports = writeExecutionReport(resolve(runDir));
    console.log(`Browser report: ${reports.htmlPath}`);
    console.log(`Markdown report: ${reports.reportPath}`);
  }
}
