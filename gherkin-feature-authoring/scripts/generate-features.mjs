#!/usr/bin/env node

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import { appSlugFromUrl, workflowSlug } from "./slugify.mjs";

function usage() {
  console.log(`Generate Gherkin features from a validated discovery bundle

Usage:
  node generate-features.mjs <discovery.json> [--output <directory>]
`);
}

function valueAfter(args, option) {
  const index = args.indexOf(option);
  return index === -1 ? "" : args[index + 1];
}

function escapeGherkin(value) {
  return String(value ?? "unknown").replace(/[\r\n]+/g, " ").replace(/"/g, "'").trim();
}

function readDiscovery(path) {
  if (!existsSync(path)) throw new Error(`Discovery file was not found: ${path}`);
  const doc = JSON.parse(readFileSync(path, "utf8"));
  if (doc.schemaVersion !== "1.0.0") throw new Error("Only discovery schema 1.0.0 is supported.");
  if (doc._starterNotes?.length) throw new Error("Discovery still contains starter placeholders.");
  if (!doc.workflowGoals?.length && !doc.scenarios?.length) {
    throw new Error("Discovery contains no workflow goals or scenarios.");
  }
  return doc;
}

function sourceHash(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function buildIndexes(doc) {
  return {
    pages: new Map((doc.pages || []).map((item) => [item.id, item])),
    states: new Map((doc.states || []).map((item) => [item.id, item])),
    elements: new Map((doc.elements || []).map((item) => [item.id, item])),
    locators: new Map((doc.locators || []).map((item) => [item.id, item])),
    actions: new Map((doc.actions || []).map((item) => [item.id, item])),
  };
}

function scenariosForGoal(goal, scenarios, indexes) {
  const explicit = scenarios.filter((scenario) => scenario.workflowGoalId === goal.id);
  if (explicit.length || scenarios.some((scenario) => scenario.workflowGoalId)) return explicit;
  const goalActions = new Set(goal.observedPath || []);
  const entryPageId = indexes.states.get(goal.entryStateId)?.pageId;
  return scenarios.filter((scenario) =>
    (scenario.steps || []).some((step) => goalActions.has(step.actionId)) ||
    (entryPageId && (scenario.pageIds || []).includes(entryPageId))
  );
}

/**
 * Map a discovery precondition to the single supported Given step.
 * Returns null when the precondition has no executable equivalent.
 */
function preconditionStep(scenario, goal) {
  const text = [...(scenario.preconditions || []), ...(goal.preconditions || [])].join(" ");
  if (/authenticat|logged in|log(ged)? ?in|session active|signed in/i.test(text)) return "the user is authenticated";
  if (/entry page|application is reachable|reachable|loaded/i.test(text)) return "the user is on the application entry page";
  return null;
}

/** Map one discovery action to a step phrase supported by qa-engine/gherkin-steps.mjs. */
function stepFromAction(step, indexes) {
  const action = indexes.actions.get(step.actionId);
  const element = indexes.elements.get(step.assertionTargetIds?.[0] || action?.elementId);
  const label = escapeGherkin(element?.label || element?.accessibleName || step.description || "the target");
  const kind = String(action?.kind || "unknown").toLowerCase().split(/\s+/)[0];
  const constraints = String(element?.constraints || "");
  const sensitive = /credential:secret|password|secret|token/i.test(`${constraints} ${element?.label || ""}`);
  let keyword = "When";
  let text = null;

  if (kind === "assert_text") {
    keyword = "Then";
    text = `the application displays "${escapeGherkin(action?.expected || action?.actual || label)}"`;
  } else if (kind === "assert_visible") {
    keyword = "Then";
    if (element?.kind === "field") text = `the user sees the "${label}" field`;
    else if (element?.kind === "button") text = `the user sees the "${label}" button`;
    else text = `the user sees "${label}"`;
  } else if (kind === "assert_url") {
    keyword = "Then";
    text = `the page address contains "${escapeGherkin(action?.expected)}"`;
  } else if (["fill", "type", "enter"].includes(kind)) {
    if (action?.input === "invalid test value") text = `the user enters an invalid test value in the "${label}" field`;
    else if (/credential:username/.test(constraints) || action?.input === "approved username") text = `the user enters the approved username in the "${label}" field`;
    else if (sensitive || action?.input == null || typeof action.input !== "string") text = `the user enters the approved test value in the "${label}" field`;
    else text = `the user enters "${escapeGherkin(action.input)}" in the "${label}" field`;
  } else if (kind === "submit") {
    text = `the user submits the "${label}"`;
  } else if (kind === "select" && typeof action?.input === "string") {
    text = `the user selects "${escapeGherkin(action.input)}" from "${label}"`;
  } else if (["click", "select", "navigate"].includes(kind) && element) {
    text = `the user selects "${label}"`;
  } else if (kind === "goto" || (kind === "navigate" && !element)) {
    keyword = "Given";
    text = `the user is on the "${escapeGherkin(indexes.pages.get(indexes.states.get(action?.toStateId)?.pageId)?.route || label)}" page`;
  } else if (kind === "wait") {
    text = `the user waits until "${escapeGherkin(action?.waitCondition || label)}" is displayed`;
  }

  return {
    keyword,
    text: text || `the user performs "${escapeGherkin(kind)}" on "${label}"`,
    supported: Boolean(text),
    action,
    locator: indexes.locators.get(step.locatorId || action?.locatorId),
  };
}

function scenarioTags(goal, scenario, renderedSteps) {
  const tags = new Set();
  if (goal.status === "candidate" || goal.status === "blocked") tags.add("manual");
  for (const { rendered } of renderedSteps) {
    if (!rendered.action) continue;
    if (!rendered.supported) tags.add("manual");
    if (["blocked", "incomplete"].includes(rendered.action.outcome)) tags.add("manual");
    if (rendered.locator && rendered.locator.status !== "verified") tags.add("wip");
  }
  if (!renderedSteps.some(({ rendered }) => rendered.keyword === "Then")) tags.add("manual");
  if (["positive", "negative", "boundary", "validation"].includes(scenario.type)) tags.add(scenario.type);
  if (!tags.has("manual") && !tags.has("wip") && (scenario.type || "positive") === "positive") tags.add("smoke");
  return [...tags].sort();
}

/** Precondition Given plus action steps, with And for repeated keywords. */
function renderScenarioSteps(scenario, goal, indexes) {
  const steps = [];
  const given = preconditionStep(scenario, goal);
  if (given) steps.push({ step: null, rendered: { keyword: "Given", text: given, supported: true, action: null, locator: null } });
  for (const step of [...(scenario.steps || [])].sort((a, b) => a.order - b.order)) {
    steps.push({ step, rendered: stepFromAction(step, indexes) });
  }
  let previous = "";
  for (const item of steps) {
    item.display = item.rendered.keyword === previous ? "And" : item.rendered.keyword;
    previous = item.rendered.keyword;
  }
  return steps;
}

function renderFeature({ goal, scenarios, doc, indexes, sourcePath }) {
  const lines = [
    `# Provenance: discoveryRun=${doc.run.id} source=${sourcePath}`,
    `@domain_${appSlugFromUrl(doc.run.targetUrl)}`,
    `Feature: ${escapeGherkin(goal.goal)}`,
    "",
  ];

  const rendered = [];
  for (const scenario of scenarios) {
    const steps = renderScenarioSteps(scenario, goal, indexes);
    const tags = scenarioTags(goal, scenario, steps);
    rendered.push({ scenario, steps, tags });
    lines.push(`  ${tags.map((tag) => `@${tag}`).join(" ")}`);
    lines.push(`  Scenario: ${escapeGherkin(scenario.title)}`);
    for (const item of steps) lines.push(`    ${item.display} ${item.rendered.text}`);
    lines.push("");
  }

  return { text: lines.join("\n"), rendered };
}

function buildHandoff(doc, sourcePath, features, traceability, counts, openQuestions) {
  return {
    schemaVersion: "1.0.0",
    discoveryRunId: doc.run.id,
    discoveryPath: sourcePath,
    generatedAt: new Date().toISOString(),
    sourceIntegrity: {
      discoveryJsonSha256: sourceHash(sourcePath),
      verifiedAt: new Date().toISOString(),
    },
    features,
    traceability,
    counts,
    readiness: doc.run.readiness || "review_required",
    openQuestions,
    verification: {},
  };
}

function renderReport(doc, features, counts, openQuestions) {
  const list = (items) => items.map((item) => `- ${item}`).join("\n") || "- None recorded.";
  return `# Feature Report\n\nGenerated from discovery run **${doc.run.id}**.\n\n` +
    `- Target: ${doc.run.targetUrl}\n- Status: ${doc.run.status}\n- Readiness: ${doc.run.readiness}\n` +
    `- Feature files: ${counts.featureFiles}\n- Scenarios: ${counts.scenarios} ` +
    `(${counts.manualScenarios} @manual, ${counts.wipScenarios} @wip; these are skipped by the default runner)\n` +
    `- Gherkin steps: ${counts.gherkinSteps}\n\n` +
    `## Included features\n\n${list(features.map((feature) => feature.file))}\n\n` +
    `## Open questions\n\n${list(openQuestions)}\n\n` +
    `## Limitations\n\n${list(doc.run.limitations || [])}\n`;
}

function main(args) {
  if (!args.length || args.includes("--help")) {
    usage();
    return;
  }
  const sourcePath = resolve(args[0]);
  const doc = readDiscovery(sourcePath);
  const indexes = buildIndexes(doc);
  const outputRoot = resolve(valueAfter(args, "--output") || join("feature_specs", `${appSlugFromUrl(doc.run.targetUrl)}-${doc.run.id}`));
  if (existsSync(outputRoot)) throw new Error(`Output directory already exists: ${outputRoot}`);
  mkdirSync(outputRoot, { recursive: true });

  const features = [];
  const skippedGoals = [];
  const traceability = {};
  const usedSlugs = new Set();
  let scenariosCount = 0;
  let stepsCount = 0;
  let manualScenarios = 0;
  let wipScenarios = 0;
  const scenarios = doc.scenarios || [];

  for (const goal of doc.workflowGoals || []) {
    const matched = scenariosForGoal(goal, scenarios, indexes);
    if (!matched.length) {
      skippedGoals.push(`${goal.goal}: no scenarios were recorded in discovery`);
      continue;
    }
    let featureSlug = workflowSlug(goal.goal, goal.id);
    for (let n = 2; usedSlugs.has(featureSlug); n += 1) featureSlug = `${workflowSlug(goal.goal, goal.id)}-${n}`;
    usedSlugs.add(featureSlug);
    const file = `${featureSlug}.feature`;
    const feature = renderFeature({ goal, scenarios: matched, doc, indexes, sourcePath });
    writeFileSync(join(outputRoot, file), feature.text, "utf8");
    features.push({ featureSlug, workflowGoalId: goal.id, file });
    scenariosCount += matched.length;
    for (const { scenario, steps, tags } of feature.rendered) {
      if (tags.includes("manual")) manualScenarios += 1;
      if (tags.includes("wip")) wipScenarios += 1;
      steps.forEach(({ step, rendered, display }, index) => {
        const action = rendered.action;
        traceability[`${featureSlug}|${scenario.id}|${index + 1}`] = {
          gherkinStep: `${display} ${rendered.text}`,
          stepType: rendered.keyword,
          actionId: step?.actionId || null,
          fromStateId: step?.fromStateId || action?.fromStateId || goal.entryStateId || null,
          toStateId: step?.toStateId || action?.toStateId || goal.entryStateId || null,
          locatorId: step?.locatorId || action?.locatorId || null,
          locatorExpression: rendered.locator?.expression || null,
          requirementIds: [],
          evidenceIds: action?.evidenceIds || [],
          waitCondition: step?.waitCondition || action?.waitCondition || null,
          status: !step || rendered.locator?.status === "verified" ? "verified" : "unknown",
        };
        stepsCount += 1;
      });
    }
  }
  if (!features.length) throw new Error("Discovery contains no scenarios that can be rendered as features.");

  const openQuestions = [...(doc.frontier?.validationGaps || []), ...skippedGoals];
  const counts = {
    workflowsIncluded: features.length,
    featureFiles: features.length,
    scenarios: scenariosCount,
    gherkinSteps: stepsCount,
    manualScenarios,
    wipScenarios,
    openQuestions: openQuestions.length,
  };
  writeFileSync(join(outputRoot, "handoff.json"), JSON.stringify(buildHandoff(doc, sourcePath, features, traceability, counts, openQuestions), null, 2) + "\n", "utf8");
  writeFileSync(join(outputRoot, "FEATURE_REPORT.md"), renderReport(doc, features, counts, openQuestions), "utf8");
  console.log(outputRoot);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Feature generation error: ${error.message}`);
  process.exitCode = 1;
}