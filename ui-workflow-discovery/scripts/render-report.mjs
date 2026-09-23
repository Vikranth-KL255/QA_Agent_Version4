#!/usr/bin/env node
/**
 * Deterministic Markdown report from discovery.json
 * Usage: node render-report.mjs <absolute-path-to-discovery.json> [--overwrite]
 */

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATE_PATH = join(__dirname, "../assets/report-template.md");
const REPORT_NAME = "WORKFLOW REPORT.md";

function loadJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function mdEscape(s) {
  if (s == null) return "—";
  return String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function renderWorkflowGoals(goals, actionsById) {
  if (!goals?.length) return "_No workflow goals recorded._\n";
  return goals
    .map((g) => {
      const pathSteps = (g.observedPath || [])
        .map((id) => actionsById.get(id)?.kind || id)
        .join(" → ");
      return `### ${mdEscape(g.id)}: ${mdEscape(g.goal)}

- Status: ${mdEscape(g.status)}
- Entry state: ${mdEscape(g.entryStateId)}
- Observed path: ${pathSteps || "—"}
- Completion: ${mdEscape(g.completionCriteria)}
`;
    })
    .join("\n");
}

function renderPages(pages, statesByPage) {
  if (!pages?.length) return "_No pages recorded._\n";
  return pages
    .map((p) => {
      const stateCount = (statesByPage.get(p.id) || []).length;
      return `### ${mdEscape(p.name)} (\`${p.id}\`)

- Purpose: ${mdEscape(p.purpose)}
- Route: ${mdEscape(p.route)}
- States: ${stateCount}
`;
    })
    .join("\n");
}

function renderRequirements(reqs) {
  if (!reqs?.length) return "_No requirements recorded._\n";
  return reqs
    .map(
      (r) =>
        `- **${r.id}** (${r.status}): ${mdEscape(r.statement)}${r.source ? ` — _${mdEscape(r.source)}_` : ""}`
    )
    .join("\n");
}

function renderScenarios(scenarios) {
  if (!scenarios?.length) return "_No scenarios recorded._\n";
  return scenarios
    .map((s) => {
      const steps = (s.steps || [])
        .sort((a, b) => a.order - b.order)
        .map((st) => `  ${st.order}. ${mdEscape(st.description)}`)
        .join("\n");
      return `### ${mdEscape(s.title)} (\`${s.id}\`)

${steps}

- Expected: ${mdEscape(s.expectedResult)}
- Review: ${mdEscape(s.reviewStatus)}
`;
    })
    .join("\n");
}

function renderCoverage(coverage) {
  if (!coverage?.length) return "_No coverage entries._\n";
  return coverage
    .map((c) => {
      const row = (name, slice) =>
        `| ${name} | ${slice.applicability} | ${(slice.observedCases || []).length} | ${(slice.proposedCases || []).length} | ${(slice.gaps || []).length} |`;
      return `### Page \`${c.pageId}\` (\`${c.id}\`)

| Type | Applicability | Observed | Proposed | Gaps |
|------|---------------|----------|----------|------|
${row("Positive", c.positive)}
${row("Negative", c.negative)}
${row("Boundary", c.boundary)}
${row("Validation", c.validation)}
`;
    })
    .join("\n");
}

function renderLocators(locators) {
  const verified = (locators || []).filter((l) => l.status === "verified");
  if (!verified.length) return "_No verified locators._\n";
  return verified
    .map((l) => `- \`${l.id}\`: \`${mdEscape(l.expression)}\` (state: ${l.stateId})`)
    .join("\n");
}

function renderBlockers(blockers) {
  if (!blockers?.length) return "_No blockers._\n";
  return blockers.map((b) => `- **${b.kind}**: ${mdEscape(b.description)} (\`${b.id}\`)`).join("\n");
}

function renderFrontier(frontier) {
  if (!frontier) return "";
  const sections = [
    ["Unvisited branches", frontier.unvisitedBranchIds],
    ["Missing approvals", frontier.missingApprovals],
    ["Missing requirements", frontier.missingRequirements],
    ["Locator gaps", frontier.locatorGaps],
    ["Validation gaps", frontier.validationGaps],
  ];
  return sections
    .map(([title, items]) => `**${title}:** ${(items || []).length ? items.map((x) => `\`${x}\``).join(", ") : "—"}`)
    .join("\n\n");
}

function renderEvidenceIndex(evidence) {
  if (!evidence?.length) return "_No evidence._\n";
  return evidence
    .map((e) => `- \`${e.id}\` (${e.type}): ${e.relativePath || mdEscape(e.summary)}`)
    .join("\n");
}

function substitute(template, vars) {
  let out = template;
  for (const [key, value] of Object.entries(vars)) {
    out = out.replaceAll(`{{${key}}}`, value ?? "—");
  }
  return out;
}

function nestedGet(obj, path) {
  return path.split(".").reduce((o, k) => (o && o[k] != null ? o[k] : null), obj);
}

function main() {
  const args = process.argv.slice(2);
  const overwrite = args.includes("--overwrite");
  const jsonPath = resolve(args.find((a) => !a.startsWith("--")) || "");
  if (!jsonPath) {
    console.error("Usage: node render-report.mjs <absolute-path-to-discovery.json> [--overwrite]");
    process.exit(2);
  }
  if (!existsSync(jsonPath)) {
    console.error(`File not found: ${jsonPath}`);
    process.exit(2);
  }
  if (!existsSync(TEMPLATE_PATH)) {
    console.error(`Template not found: ${TEMPLATE_PATH}`);
    process.exit(2);
  }

  const doc = loadJson(jsonPath);
  const runDir = dirname(jsonPath);
  const outPath = join(runDir, REPORT_NAME);

  if (existsSync(outPath) && !overwrite) {
    console.error(`Report exists (use --overwrite): ${outPath}`);
    process.exit(1);
  }

  const actionsById = new Map((doc.actions || []).map((a) => [a.id, a]));
  const statesByPage = new Map();
  for (const s of doc.states || []) {
    if (!statesByPage.has(s.pageId)) statesByPage.set(s.pageId, []);
    statesByPage.get(s.pageId).push(s);
  }

  const locatorsVerified = (doc.locators || []).filter((l) => l.status === "verified").length;
  const screenshots = (doc.evidence || []).filter((e) => e.type === "screenshot").length;

  const auth = doc.run?.authentication;
  const authSummary = auth
    ? `Method: ${mdEscape(auth.method)}; landmark: ${mdEscape(auth.landmark)}`
    : "_Not recorded._";

  const limitations = (doc.run?.limitations || []).length
    ? doc.run.limitations.map((l) => `- ${mdEscape(l)}`).join("\n")
    : "_None recorded._";

  const validationSection = doc.validation
    ? `Ran: ${doc.validation.ranAt}; passed: **${doc.validation.passed}**`
    : "_Validation not recorded on document._";

  const executiveSummary =
    doc.run?.status === "in_progress"
      ? "Discovery in progress."
      : `Discovery ${doc.run?.status || "unknown"}; readiness **${doc.run?.readiness || "unknown"}**.`;

  const template = readFileSync(TEMPLATE_PATH, "utf8");
  const rendered = substitute(template, {
    "run.id": mdEscape(doc.run?.id),
    "run.platform": mdEscape(doc.run?.platform),
    "run.targetUrl": mdEscape(doc.run?.targetUrl),
    "run.scope": mdEscape(doc.run?.scope),
    "run.status": mdEscape(doc.run?.status),
    "run.readiness": mdEscape(doc.run?.readiness),
    "run.startedAt": mdEscape(doc.run?.startedAt),
    "run.finishedAt": mdEscape(doc.run?.finishedAt),
    "run.limits.maxStates": String(nestedGet(doc, "run.limits.maxStates") ?? "—"),
    "run.limits.maxActions": String(nestedGet(doc, "run.limits.maxActions") ?? "—"),
    "run.limits.maxRecordsPerType": String(nestedGet(doc, "run.limits.maxRecordsPerType") ?? "—"),
    "run.limits.waitTimeoutMs": String(nestedGet(doc, "run.limits.waitTimeoutMs") ?? "—"),
    "run.authenticationSummary": authSummary,
    "counts.pages": String((doc.pages || []).length),
    "counts.workflowGoals": String((doc.workflowGoals || []).length),
    "counts.states": String((doc.states || []).length),
    "counts.actions": String((doc.actions || []).length),
    "counts.locatorsVerified": String(locatorsVerified),
    "counts.scenarios": String((doc.scenarios || []).length),
    "counts.screenshots": String(screenshots),
    "counts.blockers": String((doc.blockers || []).length),
    executiveSummary,
    workflowGoalsSection: renderWorkflowGoals(doc.workflowGoals, actionsById),
    pagesSection: renderPages(doc.pages, statesByPage),
    requirementsSection: renderRequirements(doc.requirements),
    scenariosSection: renderScenarios(doc.scenarios),
    coverageSection: renderCoverage(doc.coverage),
    locatorsSection: renderLocators(doc.locators),
    blockersSection: renderBlockers(doc.blockers),
    frontierSection: renderFrontier(doc.frontier),
    validationSection,
    evidenceIndex: renderEvidenceIndex(doc.evidence),
    limitationsSection: limitations,
  });

  writeFileSync(outPath, rendered, "utf8");
  console.log(outPath);
}

main();
