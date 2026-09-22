#!/usr/bin/env node
/**
 * Schema and semantic validation for discovery.json
 * Usage: node validate-discovery.mjs <absolute-path-to-discovery.json>
 */

import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateSubset } from "./schema-validate-subset.mjs";
import { validateExpression } from "./locator-utils.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = join(__dirname, "../assets/discovery.schema.json");

const SECRET_HEURISTICS = [
  /password/i,
  /bearer\s+/i,
  /api[_-]?key/i,
  /csrf/i,
  /set-cookie/i,
  /mfa/i,
  /otp/i,
  /authorization:\s*bearer/i,
];

function loadJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function collectIds(arr, field = "id") {
  return new Set((arr || []).map((x) => x[field]).filter(Boolean));
}

function semanticValidate(doc, discoveryPath, errors) {
  const run = doc.run;
  if (run?.id === "REPLACE_RUN_ID" || run?.targetUrl === "REPLACE_TARGET_URL") {
    errors.push("run metadata still contains starter placeholders");
  }
  if (doc._starterNotes?.length) {
    errors.push("_starterNotes must be removed after run initialization");
  }

  const pageIds = collectIds(doc.pages);
  const stateIds = collectIds(doc.states);
  const elementIds = collectIds(doc.elements);
  const locatorIds = collectIds(doc.locators);
  const actionIds = collectIds(doc.actions);
  const evidenceIds = collectIds(doc.evidence);
  const approvalIds = collectIds(doc.approvals);

  for (const state of doc.states || []) {
    if (!pageIds.has(state.pageId)) {
      errors.push(`state ${state.id} references unknown pageId ${state.pageId}`);
    }
  }

  for (const el of doc.elements || []) {
    if (!stateIds.has(el.stateId)) {
      errors.push(`element ${el.id} references unknown stateId ${el.stateId}`);
    }
  }

  for (const loc of doc.locators || []) {
    if (!elementIds.has(loc.elementId)) {
      errors.push(`locator ${loc.id} references unknown elementId ${loc.elementId}`);
    }
    if (!stateIds.has(loc.stateId)) {
      errors.push(`locator ${loc.id} references unknown stateId ${loc.stateId}`);
    }
    if (!loc.recipe?.strategy) {
      errors.push(`locator ${loc.id} missing recipe.strategy`);
    }
    if (loc.status === "verified") {
      if (!loc.uniqueness) errors.push(`locator ${loc.id}: verified requires uniqueness evidence`);
      if (!loc.actionability) errors.push(`locator ${loc.id}: verified requires actionability evidence`);
    }
    try {
      validateExpression(loc.expression);
    } catch (e) {
      errors.push(`locator ${loc.id}: ${e.message}`);
    }
    if (/ref:\s*["'][a-z0-9]+["']/i.test(loc.expression)) {
      errors.push(`locator ${loc.id}: expression contains MCP-style ref`);
    }
  }

  for (const action of doc.actions || []) {
    if (!stateIds.has(action.fromStateId)) {
      errors.push(`action ${action.id} references unknown fromStateId`);
    }
    if (action.toStateId && !stateIds.has(action.toStateId)) {
      errors.push(`action ${action.id} references unknown toStateId`);
    }
    if (action.locatorId && !locatorIds.has(action.locatorId)) {
      errors.push(`action ${action.id} references unknown locatorId`);
    }
    if (action.approvalId && !approvalIds.has(action.approvalId)) {
      errors.push(`action ${action.id} references unknown approvalId`);
    }
    if (action.risk === "mutating" && !action.approvalId) {
      errors.push(`action ${action.id}: mutating action missing approvalId`);
    }
    for (const eid of action.evidenceIds || []) {
      if (!evidenceIds.has(eid)) {
        errors.push(`action ${action.id} references unknown evidence ${eid}`);
      }
    }
  }

  for (const goal of doc.workflowGoals || []) {
    for (const aid of goal.observedPath || []) {
      if (!actionIds.has(aid)) {
        errors.push(`workflowGoal ${goal.id} observedPath references unknown action ${aid}`);
      }
    }
  }

  for (const req of doc.requirements || []) {
    if (req.status === "confirmed" && !(req.evidenceIds?.length) && !req.source) {
      errors.push(`requirement ${req.id}: confirmed requires evidenceIds or source`);
    }
    if (req.pageId && !pageIds.has(req.pageId)) {
      errors.push(`requirement ${req.id} references unknown pageId`);
    }
  }

  for (const scenario of doc.scenarios || []) {
    for (const step of scenario.steps || []) {
      if (step.actionId && !actionIds.has(step.actionId)) {
        errors.push(`scenario ${scenario.id} step ${step.order} unknown actionId`);
      }
      if (step.locatorId && !locatorIds.has(step.locatorId)) {
        errors.push(`scenario ${scenario.id} step ${step.order} unknown locatorId`);
      }
    }
  }

  for (const cov of doc.coverage || []) {
    if (!pageIds.has(cov.pageId)) {
      errors.push(`coverage ${cov.id} references unknown pageId`);
    }
    for (const slice of ["positive", "negative", "boundary", "validation"]) {
      if (!cov[slice]?.applicability) {
        errors.push(`coverage ${cov.id}.${slice} missing applicability`);
      }
    }
  }

  const runDir = dirname(discoveryPath);
  for (const ev of doc.evidence || []) {
    if (ev.type !== "note" && ev.relativePath) {
      const full = join(runDir, ev.relativePath);
      if (!existsSync(full)) {
        errors.push(`evidence ${ev.id}: file not found ${ev.relativePath}`);
      }
    }
    const blob = JSON.stringify(ev);
    for (const re of SECRET_HEURISTICS) {
      if (re.test(blob) && ev.type === "note" && /password|token|cookie/i.test(ev.summary || "")) {
        errors.push(`evidence ${ev.id}: possible secret in evidence note`);
      }
    }
  }

  const serialized = JSON.stringify(doc);
  for (const re of SECRET_HEURISTICS) {
    if (re.test(serialized) && /"password"\s*:\s*"/i.test(serialized)) {
      errors.push("document may contain stored password field");
      break;
    }
  }

  if (run?.readiness === "ready" && doc.validation?.passed !== true) {
    errors.push("readiness ready requires validation.passed true on document");
  }

  if (run?.status === "complete" && !run.finishedAt) {
    errors.push("run.status complete requires finishedAt");
  }
}

function main() {
  const arg = process.argv[2];
  if (!arg) {
    console.error("Usage: node validate-discovery.mjs <absolute-path-to-discovery.json>");
    process.exit(2);
  }
  const discoveryPath = resolve(arg);
  if (!existsSync(discoveryPath)) {
    console.error(`File not found: ${discoveryPath}`);
    process.exit(2);
  }
  if (!existsSync(SCHEMA_PATH)) {
    console.error(`Schema not found: ${SCHEMA_PATH}`);
    process.exit(2);
  }

  let doc;
  try {
    doc = loadJson(discoveryPath);
  } catch (e) {
    console.error(`Invalid JSON: ${e.message}`);
    process.exit(1);
  }

  const schema = loadJson(SCHEMA_PATH);
  const errors = validateSubset(doc, schema, schema, "$");
  semanticValidate(doc, discoveryPath, errors);

  const ranAt = new Date().toISOString();
  const passed = errors.length === 0;

  if (process.argv.includes("--json-out")) {
    console.log(JSON.stringify({ ranAt, passed, errors }, null, 2));
  } else if (passed) {
    console.log("OK");
  } else {
    console.error("Validation failed:");
    for (const e of errors) console.error(`  - ${e}`);
  }

  process.exit(passed ? 0 : 1);
}

main();
