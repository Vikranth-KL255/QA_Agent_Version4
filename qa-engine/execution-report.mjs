#!/usr/bin/env node

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeReportUrl } from "./environment-config.mjs";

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

function safeReportUrl(url) {
  if (!url || url === "(not recorded)") return "(not recorded)";
  return sanitizeReportUrl(url);
}

function formatCredentialSources(credentialSources) {
  return [credentialSources?.usernameEnv, credentialSources?.passwordEnv].filter(Boolean).join(", ") || "(not recorded)";
}

export function renderReport(summary, {
  applicationName,
  runId,
  url,
  environmentName,
  baseUrl,
  credentialSources,
  features,
  tags,
  exitCode,
  runDir,
  elapsedNs,
  selfHealingEnabled = false,
  selfHealingMode = selfHealingEnabled ? "safe-auto" : "off",
  selfHealingMinConfidence = 0.72,
  healingEvents = [],
}) {
  const { totals, scenarios } = summary;
  const result = totals.failed || totals.other || exitCode ? "FAILED" : "PASSED";
  const lines = [
    `# ${applicationName || "Application"} - Execution Report`,
    "",
    `Run **${runId}**: **${result}**`,
    "",
    `- Environment: ${environmentName || "(not recorded)"}`,
    `- Base URL: ${baseUrl || url || "(not recorded)"}`,
    `- Credential sources: ${formatCredentialSources(credentialSources)}`,
    `- Target: ${url}`,
    `- Features: ${features}`,
    `- Tags: ${tags || "(all scenarios)"}`,
    `- Scenarios: ${totals.scenarios} (${totals.passed} passed, ${totals.failed} failed, ${totals.other} other)`,
    `- Gherkin steps: ${totals.steps} (${totals.stepsPassed} passed)`,
    `- Self-healing: ${selfHealingMode} (${healingEvents.length} decision${healingEvents.length === 1 ? "" : "s"}; minimum confidence ${selfHealingMinConfidence})`,
    `- Combined scenario time: ${formatDuration(totals.durationNs)}`,
    ...(elapsedNs == null ? [] : [`- Elapsed run time: ${formatDuration(elapsedNs)}`]),
    "",
  ];

  if (selfHealingEnabled || healingEvents.length) {
    lines.push("## Self-Healing Decision", "");
    if (!healingEvents.length) {
      lines.push("No locator repair decisions were recorded.", "");
    } else {
      for (const event of healingEvents) {
        lines.push(
          `- **${escapeCell(event.scenario || "Unknown scenario")}** - ${escapeCell(event.status || "decision")}: ` +
            `${escapeCell(event.step || event.description || "unnamed target")}; confidence ${Number(event.confidence || 0).toFixed(3)}; ` +
            `${escapeCell(event.reason || "")}; original: ${escapeCell(event.originalLocator?.expression || event.primaryStrategy || "not recorded")}; ` +
            `replacement: ${escapeCell(event.replacementLocator?.expression || event.strategy || "none")}; ` +
            `result: ${escapeCell(event.executionResult || "not recorded")}`
        );
        const artifacts = [
          ["DOM", event.domSnapshot],
          ["Screenshot", event.screenshot],
          ["Trace", event.trace],
          ["Proposal", event.proposalPath],
        ].filter(([, path]) => path && runDir);
        for (const [label, path] of artifacts) {
          lines.push(`  - ${label}: [${escapeCell(relative(runDir, path).replace(/\\/g, "/"))}](${escapeCell(relative(runDir, path).replace(/\\/g, "/"))})`);
        }
        for (const candidate of event.candidates || []) {
          const scores = (candidate.candidates || []).map((item) => `${escapeCell(item.description)} (${Number(item.score || 0).toFixed(3)})`);
          if (scores.length) lines.push(`  - Candidate ${escapeCell(candidate.strategy)}: ${scores.join(", ")}`);
        }
      }
      lines.push("");
    }
  }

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

export function renderHtmlReport(summary, {
  applicationName,
  runId,
  url,
  environmentName,
  baseUrl,
  credentialSources,
  features,
  tags,
  exitCode,
  runDir,
  finishedAt,
  elapsedNs,
  selfHealingEnabled = false,
  selfHealingMode = selfHealingEnabled ? "safe-auto" : "off",
  selfHealingMinConfidence = 0.72,
  healingEvents = [],
}) {
  const { totals, scenarios } = summary;
  const result = totals.failed || totals.other || exitCode ? "FAILED" : "PASSED";
  const passRate = totals.scenarios ? Math.round((totals.passed / totals.scenarios) * 100) : 0;
  const statusRank = { failed: 0, undefined: 1, pending: 1, skipped: 1, passed: 2 };
  const orderedScenarios = [...scenarios].sort(
    (left, right) => (statusRank[left.status] ?? 1) - (statusRank[right.status] ?? 1)
  );
  const reportScenarios = orderedScenarios.map((scenario) => ({
    ...scenario,
    hasScreenshot: Boolean(runDir && existsSync(join(runDir, scenario.screenshot))),
  }));
  const embeddedScenarios = JSON.stringify(reportScenarios)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  const featuresList = [...new Set(scenarios.map((scenario) => scenario.feature))].sort((a, b) => a.localeCompare(b));
  const tagsList = [...new Set(scenarios.flatMap((scenario) => scenario.tags))].sort((a, b) => a.localeCompare(b));
  const featureOptions = featuresList.map((feature) => `<option value="${escapeHtml(feature)}">${escapeHtml(feature)}</option>`).join("");
  const tagOptions = tagsList.map((tag) => `<option value="${escapeHtml(tag)}">${escapeHtml(tag)}</option>`).join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light">
  <title>${escapeHtml(applicationName || "Application")} · Execution Report</title>
  <style>
    :root {
      font-family: Inter, "Segoe UI", sans-serif;
      color: #1d302b;
      background: #f4f3ee;
      font-synthesis: none;
      --report-ink: #173b32;
      --report-muted: #687873;
      --report-line: #e3e7e1;
      --report-accent: #16745e;
      --report-surface: #fff;
    }
    body { color: #1d302b; }
    .page { width: min(1240px, 100% - 56px); padding-top: 30px; }
    .topline { margin-bottom: 18px; color: var(--report-muted); font-size: 12px; letter-spacing: .02em; }
    .brand { color: var(--report-ink); font-size: 12px; font-weight: 750; letter-spacing: .08em; }
    .brand-mark { display: none; }
    .run-head {
      align-items: center;
      min-height: 204px;
      padding: 34px 38px;
      border: 0;
      border-radius: 18px;
      background: var(--report-ink);
      color: #f7f5ed;
      box-shadow: 0 18px 44px rgb(23 59 50 / 12%);
    }
    h1 {
      max-width: 780px;
      font-family: Georgia, "Times New Roman", serif;
      font-size: clamp(34px, 5vw, 56px);
      font-weight: 500;
      letter-spacing: -.035em;
      line-height: 1.04;
    }
    .run-id { margin-top: 12px; color: #c7d7cf; font-size: 14px; }
    .verdict { padding: 11px 15px; border-radius: 999px; letter-spacing: .06em; }
    .verdict-passed { color: #133c31; background: #d8f0df; }
    .verdict-failed { color: #792d24; background: #ffe2db; }
    .meta {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0 30px;
      margin: 18px 0 24px;
      padding: 22px 26px;
      border: 1px solid var(--report-line);
      border-radius: 14px;
      background: var(--report-surface);
    }
    .meta > div { padding: 12px 0; }
    .meta dt, .detail-grid span {
      color: var(--report-muted);
      font-size: 10px;
      letter-spacing: .09em;
    }
    .meta dd { color: #253b34; font-size: 13px; line-height: 1.5; }
    .stats { gap: 12px; margin-bottom: 42px; }
    .stat {
      min-height: 104px;
      padding: 18px;
      border: 1px solid var(--report-line);
      border-radius: 14px;
      background: var(--report-surface);
      box-shadow: 0 4px 14px rgb(23 59 50 / 3%);
    }
    .stat-label { color: var(--report-muted); font-size: 12px; }
    .stat-value { margin-top: 12px; color: var(--report-ink); font-size: 30px; font-weight: 650; letter-spacing: -.04em; }
    .stat-passed { border-color: #cce4d4; background: #e8f4eb; }
    .stat-passed .stat-value { color: #176148; }
    .stat-failed { border-color: #f0d2ca; background: #fff0eb; }
    .stat-failed .stat-value { color: #a13d30; }
    .stat-value small { color: var(--report-muted); font-size: 13px; font-weight: 500; letter-spacing: 0; }
    .section-head { margin-bottom: 18px; }
    .healing-decisions { display: grid; gap: 12px; }
    .healing-decision { padding: 18px 20px; border-left: 3px solid #4c8571; border-radius: 0 10px 10px 0; background: #f5f8f4; overflow-wrap: anywhere; }
    .healing-decision-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px 18px; color: #24453a; }
    .healing-decision-head span, .healing-artifacts { color: #62736b; font-size: 12px; }
    .healing-decision p { margin: 9px 0; }
    .healing-decision dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 18px; margin: 12px 0; }
    .healing-decision dt { color: #687873; font-size: 11px; }
    .healing-decision dd { margin: 3px 0 0; color: #293f36; font-size: 12px; }
    .healing-decision details { margin-top: 8px; font-size: 12px; }
    .healing-decision summary { cursor: pointer; }
    .healing-decision a { color: #17614f; text-underline-offset: 2px; }
    h2 { color: var(--report-ink); font-family: Georgia, "Times New Roman", serif; font-size: 27px; font-weight: 500; letter-spacing: -.025em; }
    #visible-count { color: var(--report-muted); }
    .toolbar { gap: 8px; margin-bottom: 20px; }
    .toolbar input, .toolbar select, .toolbar button {
      min-height: 46px;
      border-color: #d7ded7;
      border-radius: 9px;
      color: #263a33;
    }
    .toolbar input, .toolbar select { background: #fff; }
    .toolbar button { border-color: var(--report-ink); background: var(--report-ink); color: #fff; }
    .toolbar button:hover { background: #245849; }
    .toolbar input:focus, .toolbar select:focus, .toolbar button:focus-visible, summary:focus-visible {
      outline-color: #277f68;
    }
    .feature-group { margin-bottom: 26px; }
    .feature-heading { margin-bottom: 11px; }
    .feature-heading h3 { color: var(--report-ink); font-family: Georgia, "Times New Roman", serif; font-size: 19px; font-weight: 500; }
    .feature-heading span { color: var(--report-muted); }
    .feature-scenarios { gap: 9px; }
    .scenario {
      overflow: clip;
      border: 1px solid var(--report-line);
      border-radius: 12px;
      background: var(--report-surface);
      box-shadow: 0 3px 12px rgb(23 59 50 / 3%);
      transition: border-color 160ms ease, box-shadow 160ms ease;
    }
    .scenario:hover { border-color: #b8cdc2; box-shadow: 0 8px 20px rgb(23 59 50 / 7%); }
    .scenario summary { min-height: 76px; padding: 14px 18px; }
    .status-badge { padding: 6px 9px; border-radius: 999px; letter-spacing: .04em; }
    .status-passed { color: #176148; background: #e2f4eb; }
    .status-failed { color: #963a2f; background: #fbe9e5; }
    .status-other { color: #765a16; background: #fbf1d4; }
    .scenario-title strong { color: #203a32; font-size: 15px; }
    .scenario-title small { color: var(--report-muted); }
    .scenario-metrics { color: #51665d; }
    .chevron { color: var(--report-accent); }
    .scenario-content { padding: 0 22px 20px; border-top-color: #edf0eb; }
    .detail-grid { gap: 18px; padding: 20px 0; }
    .detail-grid strong { color: #2a4138; line-height: 1.45; }
    .tag { padding: 4px 8px; border-radius: 999px; background: #edf2ec; color: #405b50; }
    .step-list { gap: 5px; }
    .step-row {
      padding: 12px 10px;
      border: 0;
      border-left: 2px solid #8abda5;
      border-radius: 0 8px 8px 0;
      background: #f6f8f4;
    }
    .step-description strong { color: #36594a; }
    .step-failed { border-left-color: #c65443; background: #fff3ef; }
    .step-other { border-left-color: #c59b3d; background: #fbf7e9; }
    .failure-details { border-left-color: #bf4c3e; border-radius: 0 9px 9px 0; background: #fff3ef; }
    .evidence img { border-color: var(--report-line); border-radius: 10px; }
    .empty-state { border-color: #c6d2c9; border-radius: 12px; }
    @media (max-width: 760px) {
      .page { width: min(100% - 36px, 640px); padding-top: 22px; }
      .run-head { min-height: 0; padding: 28px; }
      .meta { gap: 0 20px; padding: 16px 20px; }
      .stats { gap: 9px; margin-bottom: 34px; }
    }
    @media (max-width: 480px) {
      .page { width: calc(100% - 28px); padding-top: 18px; }
      .run-head { padding: 24px 20px; border-radius: 14px; }
      h1 { font-size: 36px; }
      .meta { grid-template-columns: 1fr; margin-top: 12px; padding: 12px 18px; }
      .meta > div { padding: 9px 0; }
      .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .scenario summary { padding: 12px; }
      .scenario-content { padding-right: 14px; padding-left: 14px; }
      .detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .step-row { grid-template-columns: 22px minmax(0, 1fr) 65px; gap: 7px; }
      .step-duration { grid-column: 2 / 4; text-align: left; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; }
    }
    @media print {
      :root { background: #fff; }
      .page { width: 100%; padding: 0; }
      .run-head { min-height: 0; box-shadow: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .toolbar { display: none; }
      .scenario { break-inside: avoid; box-shadow: none; }
      .scenario:not([open]) > .scenario-content { display: block; }
    }
    :root { font-family: "Segoe UI", Aptos, sans-serif; color: #202e2a; background: #f3f6f4; font-synthesis: none; }
    * { box-sizing: border-box; }
    body { margin: 0; min-width: 320px; }
    button, input, select { font: inherit; }
    .page { width: min(1120px, 100% - 40px); margin: 0 auto; padding: 38px 0 64px; }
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
    html:root { font-family: Inter, "Segoe UI", sans-serif; color: #1d302b; background: #f4f3ee; --report-ink: #173b32; --report-muted: #687873; --report-line: #e3e7e1; --report-accent: #16745e; --report-surface: #fff; }
    body { color: #1d302b; }
    body .page { width: min(1240px, 100% - 56px); padding-top: 30px; }
    body .topline { justify-content: flex-start; gap: 18px; margin-bottom: 18px; color: var(--report-muted); font-size: 12px; letter-spacing: .02em; }
    body .brand { color: var(--report-ink); font-size: 12px; font-weight: 750; letter-spacing: .08em; }
    body .brand-mark { display: none; }
    body .run-head { align-items: center; min-height: 204px; padding: 34px 38px; border: 0; border-radius: 18px; background: var(--report-ink); color: #f7f5ed; box-shadow: 0 18px 44px rgb(23 59 50 / 12%); }
    body h1 { max-width: 780px; font-family: Georgia, "Times New Roman", serif; font-size: clamp(34px, 5vw, 56px); font-weight: 500; letter-spacing: -.035em; line-height: 1.04; }
    body .run-id { margin-top: 12px; color: #c7d7cf; font-size: 14px; }
    body .verdict { padding: 11px 15px; border-radius: 999px; letter-spacing: .06em; }
    body .verdict-passed { color: #133c31; background: #d8f0df; }
    body .verdict-failed { color: #792d24; background: #ffe2db; }
    body .meta { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 30px; margin: 18px 0 24px; padding: 22px 26px; border: 1px solid var(--report-line); border-radius: 14px; background: var(--report-surface); }
    body .meta > div { padding: 12px 0; }
    body .meta dt, body .detail-grid span { color: var(--report-muted); font-size: 10px; letter-spacing: .09em; }
    body .meta dd { color: #253b34; font-size: 13px; line-height: 1.5; }
    body .stats { gap: 12px; margin-bottom: 42px; }
    body .stat { min-height: 104px; padding: 18px; border: 1px solid var(--report-line); border-radius: 14px; background: var(--report-surface); box-shadow: 0 4px 14px rgb(23 59 50 / 3%); }
    body .stat-label { color: var(--report-muted); font-size: 12px; }
    body .stat-value { margin-top: 12px; color: var(--report-ink); font-size: 30px; font-weight: 650; letter-spacing: -.04em; }
    body .stat-passed { border-color: #cce4d4; background: #e8f4eb; }
    body .stat-passed .stat-value { color: #176148; }
    body .stat-failed { border-color: #f0d2ca; background: #fff0eb; }
    body .stat-failed .stat-value { color: #a13d30; }
    body .stat-value small { color: var(--report-muted); font-size: 13px; font-weight: 500; letter-spacing: 0; }
    body .section-head { margin-bottom: 18px; }
    body h2 { color: var(--report-ink); font-family: Georgia, "Times New Roman", serif; font-size: 27px; font-weight: 500; letter-spacing: -.025em; }
    body #visible-count { color: var(--report-muted); }
    body .toolbar { gap: 8px; margin-bottom: 20px; }
    body .toolbar input, body .toolbar select, body .toolbar button { min-height: 46px; border-color: #d7ded7; border-radius: 9px; color: #263a33; }
    body .toolbar button { border-color: var(--report-ink); background: var(--report-ink); color: #fff; }
    body .toolbar button:hover { background: #245849; }
    body .toolbar input:focus, body .toolbar select:focus, body .toolbar button:focus-visible, body summary:focus-visible { outline-color: #277f68; }
    body .feature-group { margin-bottom: 26px; }
    body .feature-heading { margin-bottom: 11px; }
    body .feature-heading h3 { color: var(--report-ink); font-family: Georgia, "Times New Roman", serif; font-size: 19px; font-weight: 500; }
    body .feature-heading span { color: var(--report-muted); }
    body .feature-scenarios { gap: 9px; }
    body .scenario { overflow: clip; border: 1px solid var(--report-line); border-radius: 12px; background: var(--report-surface); box-shadow: 0 3px 12px rgb(23 59 50 / 3%); transition: border-color 160ms ease, box-shadow 160ms ease; }
    body .scenario:hover { border-color: #b8cdc2; box-shadow: 0 8px 20px rgb(23 59 50 / 7%); }
    body .scenario summary { min-height: 76px; padding: 14px 18px; }
    body .status-badge { padding: 6px 9px; border-radius: 999px; letter-spacing: .04em; }
    body .scenario-title strong { color: #203a32; font-size: 15px; }
    body .scenario-title small { color: var(--report-muted); }
    body .scenario-metrics { color: #51665d; }
    body .chevron { color: var(--report-accent); }
    body .scenario-content { padding: 0 22px 20px; border-top-color: #edf0eb; }
    body .detail-grid { gap: 18px; padding: 20px 0; }
    body .detail-grid strong { color: #2a4138; line-height: 1.45; }
    body .tag { padding: 4px 8px; border-radius: 999px; background: #edf2ec; color: #405b50; }
    body .step-list { gap: 5px; }
    body .step-row { padding: 12px 10px; border: 0; border-left: 2px solid #8abda5; border-radius: 0 8px 8px 0; background: #f6f8f4; }
    body .step-description strong { color: #36594a; }
    body .step-failed { border-left-color: #c65443; background: #fff3ef; }
    body .step-other { border-left-color: #c59b3d; background: #fbf7e9; }
    body .failure-details { border-left-color: #bf4c3e; border-radius: 0 9px 9px 0; background: #fff3ef; }
    body .evidence img { border-color: var(--report-line); border-radius: 10px; }
    body .empty-state { border-color: #c6d2c9; border-radius: 12px; }
    body .result-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 9px; margin: 0 0 14px; }
    body .quick-filter, body .text-button, body .pagination button {
      min-height: 38px;
      padding: 0 13px;
      border: 1px solid #d7ded7;
      border-radius: 999px;
      background: #fff;
      color: #28463a;
      font-size: 12px;
      font-weight: 650;
      cursor: pointer;
    }
    body .quick-filter:hover, body .pagination button:hover:not(:disabled) { border-color: #9db8a8; background: #f0f5ef; }
    body .quick-filter span { margin-left: 5px; color: var(--report-accent); }
    body .text-button { margin-left: auto; border-color: transparent; background: transparent; color: var(--report-muted); }
    body .text-button:hover { color: var(--report-ink); }
    body .toolbar { display: grid; grid-template-columns: minmax(210px, 2fr) repeat(5, minmax(120px, 1fr)) auto; align-items: end; gap: 10px; }
    body .toolbar label { display: grid; min-width: 0; gap: 5px; color: var(--report-muted); font-size: 10px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
    body .toolbar input, body .toolbar select { width: 100%; min-width: 0; padding: 0 10px; text-transform: none; letter-spacing: normal; }
    body .toolbar button { padding: 0 15px; }
    body .feature-group { overflow: clip; border: 1px solid var(--report-line); border-radius: 12px; background: #fff; }
    body .feature-heading { justify-content: space-between; min-height: 56px; margin: 0; padding: 12px 18px; cursor: pointer; list-style: none; }
    body .feature-heading::-webkit-details-marker { display: none; }
    body .feature-heading h3 { flex: 1; }
    body .feature-heading span { text-align: right; white-space: normal; }
    body .feature-scenarios { padding: 0 10px 10px; }
    body .feature-group:not([open]) > .feature-heading { margin: 0; }
    body .pagination { display: flex; align-items: center; justify-content: flex-end; gap: 7px; margin: 14px 0; }
    body .pagination button { min-height: 34px; padding: 0 11px; }
    body .pagination button:disabled { opacity: .45; cursor: not-allowed; }
    body .page-indicator { min-width: 90px; color: var(--report-muted); font-size: 12px; text-align: center; }
    body .pagination-bottom { margin-top: 18px; }
    body .empty-state { margin-top: 14px; }
    @media (max-width: 1100px) {
      body .toolbar { grid-template-columns: repeat(3, minmax(0, 1fr)); }
      body .toolbar .search-field { grid-column: 1 / -1; }
      body .toolbar > button { justify-self: start; }
    }
    @media (max-width: 760px) {
      body .page { width: min(100% - 36px, 640px); padding-top: 22px; }
      body .run-head { min-height: 0; padding: 28px; }
      body .meta { gap: 0 20px; padding: 16px 20px; }
      body .stats { gap: 9px; margin-bottom: 34px; }
      body .toolbar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      body .toolbar .search-field { grid-column: 1 / -1; }
    }
    @media (max-width: 480px) {
      body .page { width: calc(100% - 28px); padding-top: 18px; }
      body .run-head { padding: 24px 20px; border-radius: 14px; }
      body h1 { font-size: 36px; }
      body .meta { grid-template-columns: 1fr; margin-top: 12px; padding: 12px 18px; }
      body .meta > div { padding: 9px 0; }
      body .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      body .scenario summary { padding: 12px; }
      body .scenario-content { padding-right: 14px; padding-left: 14px; }
      body .detail-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      body .step-row { grid-template-columns: 22px minmax(0, 1fr) 65px; gap: 7px; }
      body .step-duration { grid-column: 2 / 4; text-align: left; }
      body .result-actions { gap: 6px; }
      body .text-button { margin-left: 0; }
      body .toolbar { grid-template-columns: 1fr 1fr; }
      body .toolbar .search-field { grid-column: 1 / -1; }
      body .toolbar > button { grid-column: 1 / -1; }
      body .feature-heading { align-items: flex-start; flex-direction: column; gap: 4px; }
      body .feature-heading span { text-align: left; }
      body .pagination { justify-content: center; flex-wrap: wrap; }
      body .pagination-bottom { margin-top: 14px; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { scroll-behavior: auto !important; transition-duration: .01ms !important; }
    }
    @media print {
      body .page { width: 100%; padding: 0; }
      body .run-head { min-height: 0; box-shadow: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      body .scenario { break-inside: avoid; box-shadow: none; }
      body .result-actions, body .toolbar, body .pagination { display: none; }
      body .feature-group { break-inside: avoid; }
      body .feature-group:not([open]) > .feature-scenarios { display: block; }
    }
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
      <div><dt>Environment</dt><dd>${escapeHtml(environmentName || "Not recorded")}</dd></div>
      <div><dt>Base URL</dt><dd>${escapeHtml(baseUrl || url || "Not recorded")}</dd></div>
      <div><dt>Credential sources</dt><dd>${escapeHtml(formatCredentialSources(credentialSources))}</dd></div>
      <div><dt>Application URL</dt><dd>${escapeHtml(url)}</dd></div>
      <div><dt>Feature source</dt><dd>${escapeHtml(features)}</dd></div>
      <div><dt>Tag filter</dt><dd>${escapeHtml(tags || "All scenarios")}</dd></div>
      <div><dt>Finished</dt><dd>${escapeHtml(finishedAt || "Not recorded")}</dd></div>
      <div><dt>Combined scenario time</dt><dd>${formatDuration(totals.durationNs)}</dd></div>
      <div><dt>Elapsed run time</dt><dd>${elapsedNs == null ? "Not recorded" : formatDuration(elapsedNs)}</dd></div>
      <div><dt>Features covered</dt><dd>${featuresList.length}</dd></div>
      <div><dt>Failure rate</dt><dd>${totals.scenarios ? ((totals.failed / totals.scenarios) * 100).toFixed(1) : "0.0"}%</dd></div>
      <div><dt>Pass rate</dt><dd>${passRate}%</dd></div>
    </dl>
    <section class="stats" aria-label="Execution summary">
      <div class="stat"><span class="stat-label">Scenarios</span><strong class="stat-value">${totals.scenarios}</strong></div>
      <div class="stat stat-passed"><span class="stat-label">Passed</span><strong class="stat-value">${totals.passed}</strong></div>
      <div class="stat stat-failed"><span class="stat-label">Failed</span><strong class="stat-value">${totals.failed}</strong></div>
      <div class="stat"><span class="stat-label">Other</span><strong class="stat-value">${totals.other}</strong></div>
      <div class="stat"><span class="stat-label">Steps passed</span><strong class="stat-value">${totals.stepsPassed}<small> / ${totals.steps}</small></strong></div>
    </section>
    ${(selfHealingEnabled || healingEvents.length) ? `
    <section aria-labelledby="self-healing-heading">
      <div class="section-head"><h2 id="self-healing-heading">Self-Healing Decision</h2><span>${escapeHtml(selfHealingMode)} · ${healingEvents.length} decision${healingEvents.length === 1 ? "" : "s"} · threshold ${escapeHtml(selfHealingMinConfidence)}</span></div>
      ${healingEvents.length
        ? `<div class="healing-decisions">${healingEvents.map((event) => {
          const artifacts = [
            ["DOM snapshot", event.domSnapshot],
            ["Screenshot", event.screenshot],
            ["Playwright trace", event.trace],
            ["Repair proposal", event.proposalPath],
          ].filter(([, path]) => path && runDir).map(([label, path]) => {
            const safePath = relative(runDir, path).replace(/\\/g, "/");
            return `<a href="${escapeHtml(safePath)}">${escapeHtml(label)}</a>`;
          }).join(" · ");
          const candidateList = (event.candidates || []).map((candidate) => {
            const matches = (candidate.candidates || []).map((item) =>
              `<li>${escapeHtml(item.description)} - ${Number(item.score || 0).toFixed(3)} confidence; ` +
                `matched factors: ${Object.entries(item.factors || {}).filter(([, matched]) => matched).map(([factor]) => escapeHtml(factor)).join(", ") || "none"}</li>`
            ).join("");
            return matches ? `<details><summary>${escapeHtml(candidate.strategy)} (${candidate.count} match${candidate.count === 1 ? "" : "es"})</summary><ul>${matches}</ul></details>` : "";
          }).join("");
          return `<article class="healing-decision"><div class="healing-decision-head"><strong>${escapeHtml(event.scenario || "Unknown scenario")}</strong><span>${escapeHtml(event.status || "decision")} · ${Number(event.confidence || 0).toFixed(3)} confidence</span></div>` +
            `<p>${escapeHtml(event.step || event.description || "unnamed target")}</p>` +
            `<dl><div><dt>Reason</dt><dd>${escapeHtml(event.reason || "Not recorded")}</dd></div>` +
            `<div><dt>Page</dt><dd>${escapeHtml(event.url || "Not recorded")} ${event.pageTitle ? `· ${escapeHtml(event.pageTitle)}` : ""}</dd></div>` +
            `<div><dt>Original locator</dt><dd>${escapeHtml(event.originalLocator?.type || event.primaryStrategy || "Not recorded")} · ${escapeHtml(event.originalLocator?.expression || "Not recorded")}</dd></div>` +
            `<div><dt>Proposed locator</dt><dd>${escapeHtml(event.replacementLocator?.type || event.strategy || "None")} · ${escapeHtml(event.replacementLocator?.expression || "None")}</dd></div>` +
            `<div><dt>Result</dt><dd>${escapeHtml(event.executionResult || "Not recorded")}</dd></div></dl>` +
            `${candidateList}${artifacts ? `<p class="healing-artifacts">${artifacts}</p>` : ""}</article>`;
        }).join("")}</div>`
        : "<p>No locator repair decisions were recorded.</p>"}
    </section>` : ""}
    <section aria-labelledby="scenario-heading">
      <div class="section-head"><h2 id="scenario-heading">Scenario results</h2><span id="visible-count" aria-live="polite">Loading ${scenarios.length} scenarios</span></div>
      <div class="result-actions">
        <button class="quick-filter" id="failures-only" type="button">Review failures <span>${totals.failed}</span></button>
        <button class="quick-filter" id="show-all" type="button">All scenarios <span>${totals.scenarios}</span></button>
        <button class="text-button" id="toggle-details" type="button">Expand scenarios on page</button>
        <button class="text-button" id="print-report" type="button">Print complete report</button>
      </div>
      <div class="toolbar">
        <label class="search-field"><span>Search</span><input id="scenario-search" type="search" placeholder="Scenario, step, error, feature, or tag" aria-label="Search scenarios"></label>
        <label><span>Result</span><select id="status-filter" aria-label="Filter by result"><option value="all">All results</option><option value="failed">Failed</option><option value="other">Other</option><option value="passed">Passed</option></select></label>
        <label><span>Feature</span><select id="feature-filter" aria-label="Filter by feature"><option value="all">All features</option>${featureOptions}</select></label>
        <label><span>Tag</span><select id="tag-filter" aria-label="Filter by tag"><option value="all">All tags</option>${tagOptions}</select></label>
        <label><span>Sort</span><select id="sort-order" aria-label="Sort scenarios"><option value="priority">Failures first</option><option value="duration-desc">Longest first</option><option value="duration-asc">Shortest first</option><option value="name">Scenario name</option><option value="feature">Feature name</option></select></label>
        <label><span>Per page</span><select id="page-size" aria-label="Scenarios per page"><option value="25">25</option><option value="50" selected>50</option><option value="100">100</option></select></label>
        <button id="clear-filters" type="button">Reset</button>
      </div>
      <nav class="pagination" aria-label="Scenario result pages">
        <button type="button" data-page="first" aria-label="First page">First</button>
        <button type="button" data-page="previous" aria-label="Previous page">Previous</button>
        <span class="page-indicator" aria-live="polite"></span>
        <button type="button" data-page="next" aria-label="Next page">Next</button>
        <button type="button" data-page="last" aria-label="Last page">Last</button>
      </nav>
      <div id="scenario-list" aria-live="polite"></div>
      <p class="empty-state" id="empty-state" hidden>No scenarios match these filters.</p>
      <nav class="pagination pagination-bottom" aria-label="Scenario result pages">
        <button type="button" data-page="first" aria-label="First page">First</button>
        <button type="button" data-page="previous" aria-label="Previous page">Previous</button>
        <span class="page-indicator" aria-live="polite"></span>
        <button type="button" data-page="next" aria-label="Next page">Next</button>
        <button type="button" data-page="last" aria-label="Last page">Last</button>
      </nav>
      <noscript><p class="empty-state">Enable JavaScript to search and browse the complete scenario report.</p></noscript>
    </section>
  </main>
  <script id="report-data" type="application/json">${embeddedScenarios}</script>
  <script>
    const scenarios = JSON.parse(document.querySelector('#report-data').textContent);
    const search = document.querySelector('#scenario-search');
    const statusFilter = document.querySelector('#status-filter');
    const featureFilter = document.querySelector('#feature-filter');
    const tagFilter = document.querySelector('#tag-filter');
    const sortOrder = document.querySelector('#sort-order');
    const pageSize = document.querySelector('#page-size');
    const scenarioList = document.querySelector('#scenario-list');
    const visibleCount = document.querySelector('#visible-count');
    const empty = document.querySelector('#empty-state');
    let currentPage = 1;
    let visibleScenarios = [];
    let allDetailsOpen = false;
    let printAll = false;
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[character]);
    const formatDuration = (nanoseconds) => {
      const seconds = nanoseconds / 1e9;
      return seconds >= 60
        ? Math.floor(seconds / 60) + 'm ' + (seconds % 60).toFixed(1) + 's'
        : seconds.toFixed(1) + 's';
    };
    function renderScenario(scenario) {
      const status = ['passed', 'failed'].includes(scenario.status) ? scenario.status : 'other';
      const tagsMarkup = scenario.tags.map((tag) => '<span class="tag">' + escapeHtml(tag) + '</span>').join('');
      const screenshot = scenario.hasScreenshot
        ? '<figure class="evidence"><img src="' + escapeHtml(scenario.screenshot) + '" alt="Failure evidence for ' + escapeHtml(scenario.name) + '"><figcaption>Failure screenshot</figcaption></figure>'
        : '';
      const failureDetails = scenario.status === 'passed' ? '' : '<div class="failure-details">'
        + (scenario.failedStep ? '<p><strong>Failed step</strong><br>' + escapeHtml(scenario.failedStep) + '</p>' : '')
        + (scenario.error ? '<p><strong>Error</strong></p><pre>' + escapeHtml(scenario.error) + '</pre>' : '')
        + '</div>';
      const stepRows = scenario.stepResults.map((step, index) => {
        const stepStatus = ['passed', 'failed'].includes(step.status) ? step.status : 'other';
        return '<li class="step-row step-' + stepStatus + '">'
          + '<span class="step-index">' + (index + 1) + '</span>'
          + '<span class="step-description"><strong>' + escapeHtml(step.keyword) + '</strong> ' + escapeHtml(step.text)
          + (step.error ? '<small class="step-error">' + escapeHtml(step.error) + '</small>' : '') + '</span>'
          + '<span class="step-status status-' + stepStatus + '">' + escapeHtml(step.status) + '</span>'
          + '<span class="step-duration">' + formatDuration(step.durationNs) + '</span></li>';
      }).join('');
      return '<details class="scenario"' + (allDetailsOpen ? ' open' : '') + '>'
        + '<summary><span class="status-badge status-' + status + '">' + escapeHtml(scenario.status) + '</span>'
        + '<span class="scenario-title"><strong>' + escapeHtml(scenario.name) + '</strong><small>' + escapeHtml(scenario.feature) + '</small></span>'
        + '<span class="scenario-metrics">' + scenario.stepsPassed + '/' + scenario.steps + ' steps <span aria-hidden="true">·</span> ' + formatDuration(scenario.durationNs) + '</span>'
        + '<span class="chevron" aria-hidden="true">+</span></summary>'
        + '<div class="scenario-content"><div class="detail-grid">'
        + '<div><span>Feature</span><strong>' + escapeHtml(scenario.feature) + '</strong></div>'
        + '<div><span>Step results</span><strong>' + scenario.stepsPassed + ' of ' + scenario.steps + ' passed</strong></div>'
        + '<div><span>Duration</span><strong>' + formatDuration(scenario.durationNs) + '</strong></div>'
        + '<div><span>Tags</span><strong>' + (tagsMarkup || 'None') + '</strong></div></div>'
        + '<h4 class="steps-heading">Test steps <span>' + scenario.stepResults.length + '</span></h4>'
        + '<ol class="step-list">' + (stepRows || '<li class="no-steps">No Gherkin steps were recorded.</li>') + '</ol>'
        + failureDetails + screenshot + '</div></details>';
    }
    function renderPage() {
      const query = search.value.trim().toLowerCase();
      visibleScenarios = scenarios.filter((scenario) => {
        const searchable = [scenario.feature, scenario.name, ...scenario.tags, scenario.failedStep, scenario.error,
          ...scenario.stepResults.flatMap((step) => [step.keyword, step.text, step.error])]
          .join(' ').toLowerCase();
        const status = ['passed', 'failed'].includes(scenario.status) ? scenario.status : 'other';
        return searchable.includes(query)
          && (statusFilter.value === 'all' || status === statusFilter.value)
          && (featureFilter.value === 'all' || scenario.feature === featureFilter.value)
          && (tagFilter.value === 'all' || scenario.tags.includes(tagFilter.value));
      });
      if (sortOrder.value === 'duration-desc') visibleScenarios.sort((a, b) => b.durationNs - a.durationNs);
      else if (sortOrder.value === 'duration-asc') visibleScenarios.sort((a, b) => a.durationNs - b.durationNs);
      else if (sortOrder.value === 'name') visibleScenarios.sort((a, b) => a.name.localeCompare(b.name));
      else if (sortOrder.value === 'feature') visibleScenarios.sort((a, b) => a.feature.localeCompare(b.feature) || a.name.localeCompare(b.name));
      const size = printAll ? Math.max(1, scenarios.length) : Number(pageSize.value);
      const pageCount = Math.max(1, Math.ceil(visibleScenarios.length / size));
      currentPage = Math.min(currentPage, pageCount);
      const start = (currentPage - 1) * size;
      const pageScenarios = visibleScenarios.slice(start, start + size);
      const grouped = new Map();
      for (const scenario of pageScenarios) {
        if (!grouped.has(scenario.feature)) grouped.set(scenario.feature, []);
        grouped.get(scenario.feature).push(scenario);
      }
      scenarioList.innerHTML = [...grouped].map(([feature, pageItems]) => {
        const totalForFeature = visibleScenarios.filter((scenario) => scenario.feature === feature);
        const passed = totalForFeature.filter((scenario) => scenario.status === 'passed').length;
        const failed = totalForFeature.filter((scenario) => scenario.status === 'failed').length;
        return '<details class="feature-group" open><summary class="feature-heading"><h3>' + escapeHtml(feature)
          + '</h3><span>' + pageItems.length + ' on this page · ' + totalForFeature.length + ' matching · '
          + passed + ' passed · ' + failed + ' failed</span></summary><div class="feature-scenarios">'
          + pageItems.map(renderScenario).join('') + '</div></details>';
      }).join('');
      const shownStart = visibleScenarios.length ? start + 1 : 0;
      const shownEnd = Math.min(start + size, visibleScenarios.length);
      visibleCount.textContent = 'Showing ' + shownStart + '-' + shownEnd + ' of ' + visibleScenarios.length + ' matching · ' + scenarios.length + ' total';
      empty.hidden = visibleScenarios.length !== 0;
      for (const indicator of document.querySelectorAll('.page-indicator')) {
        indicator.textContent = 'Page ' + currentPage + ' of ' + pageCount;
      }
      for (const button of document.querySelectorAll('[data-page="first"], [data-page="previous"]')) button.disabled = currentPage <= 1;
      for (const button of document.querySelectorAll('[data-page="next"], [data-page="last"]')) button.disabled = currentPage >= pageCount;
    }
    function resetToFirstPage() { currentPage = 1; renderPage(); }
    search.addEventListener('input', resetToFirstPage);
    for (const control of [statusFilter, featureFilter, tagFilter, sortOrder, pageSize]) {
      control.addEventListener('change', resetToFirstPage);
    }
    document.querySelectorAll('[data-page]').forEach((button) => button.addEventListener('click', () => {
      const pageCount = Math.max(1, Math.ceil(visibleScenarios.length / Number(pageSize.value)));
      if (button.dataset.page === 'first') currentPage = 1;
      else if (button.dataset.page === 'previous') currentPage -= 1;
      else if (button.dataset.page === 'next') currentPage += 1;
      else currentPage = pageCount;
      renderPage();
      document.querySelector('#scenario-heading').scrollIntoView({ block: 'start' });
    }));
    document.querySelector('#failures-only').addEventListener('click', () => {
      statusFilter.value = 'failed';
      resetToFirstPage();
    });
    document.querySelector('#show-all').addEventListener('click', () => {
      statusFilter.value = 'all';
      resetToFirstPage();
    });
    document.querySelector('#toggle-details').addEventListener('click', (event) => {
      allDetailsOpen = !allDetailsOpen;
      event.currentTarget.textContent = allDetailsOpen ? 'Collapse scenarios on page' : 'Expand scenarios on page';
      renderPage();
    });
    document.querySelector('#print-report').addEventListener('click', () => window.print());
    let printState;
    window.addEventListener('beforeprint', () => {
      printState = { currentPage };
      printAll = true;
      currentPage = 1;
      renderPage();
    });
    window.addEventListener('afterprint', () => {
      if (!printState) return;
      printAll = false;
      currentPage = printState.currentPage;
      printState = undefined;
      renderPage();
    });
    document.querySelector('#clear-filters').addEventListener('click', () => {
      search.value = '';
      statusFilter.value = 'all';
      featureFilter.value = 'all';
      tagFilter.value = 'all';
      sortOrder.value = 'priority';
      pageSize.value = '50';
      allDetailsOpen = false;
      document.querySelector('#toggle-details').textContent = 'Expand scenarios on page';
      resetToFirstPage();
      search.focus();
    });
    renderPage();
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
  const healingDirectory = join(runDir, "self-healing");
  const healingPath = join(runDir, "self-healing.jsonl");
  let healingEvents = existsSync(healingDirectory)
    ? readdirSync(healingDirectory)
      .filter((file) => file.endsWith(".json"))
      .sort()
      .map((file) => {
        try {
          return JSON.parse(readFileSync(join(healingDirectory, file), "utf8"));
        } catch (error) {
          throw new Error(`Invalid self-healing decision at ${join(healingDirectory, file)}: ${error.message}`);
        }
      })
    : [];
  if (!healingEvents.length && existsSync(healingPath)) {
    healingEvents = readFileSync(healingPath, "utf8").split(/\r?\n/).filter(Boolean).map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`Invalid self-healing event at ${healingPath}:${index + 1}: ${error.message}`);
      }
    });
  }
  const reportPath = join(runDir, "EXECUTION_REPORT.md");
  const startedAt = Date.parse(meta.startedAt || "");
  const finishedAt = Date.parse(meta.finishedAt || "");
  const elapsedNs = Number.isFinite(startedAt) && Number.isFinite(finishedAt)
    ? Math.max(0, finishedAt - startedAt) * 1e6
    : undefined;
  const safeUrl = safeReportUrl(meta.url);
  const safeBaseUrl = safeReportUrl(meta.baseUrl || meta.url);
  const reportOptions = {
    applicationName: meta.applicationName || resolveApplicationName(safeUrl),
    runId: meta.runId || runDir.split(/[\\/]/).pop(),
    url: safeUrl,
    environmentName: meta.environmentName || "",
    baseUrl: safeBaseUrl,
    credentialSources: meta.credentialSources || {},
    features: meta.features || "(not recorded)",
    tags: meta.tags || "",
    exitCode: meta.exitCode || 0,
    selfHealingEnabled: meta.selfHealingEnabled === true,
    selfHealingMode: meta.selfHealingMode || (meta.selfHealingEnabled ? "safe-auto" : "off"),
    selfHealingMinConfidence: meta.selfHealingMinConfidence ?? 0.72,
    healingEvents,
    runDir,
    finishedAt: meta.finishedAt || "",
    elapsedNs,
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
