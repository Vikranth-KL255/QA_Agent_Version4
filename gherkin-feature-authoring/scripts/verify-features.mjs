#!/usr/bin/env node
/**
 * Verify generated feature specification output.
 * Usage: node verify-features.mjs <absolute-output-dir> [--manifest handoff.json] [--discovery <path>]
 */

import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const TAG_ALLOWLIST = new Set([
  "manual",
  "wip",
  "positive",
  "negative",
  "boundary",
  "validation",
  "smoke",
  "regression",
]);

const DOMAIN_TAG_RE = /^@domain_[a-z0-9][a-z0-9_-]*$/;

const SECRET_PATTERNS = [
  /password\s*[:=]/i,
  /bearer\s+/i,
  /api[_-]?key/i,
  /\bcsrf\b/i,
  /session[_-]?id\s*[:=]/i,
  /authorization:\s*bearer/i,
];

const HYGIENE_PATTERNS = [
  /\bpage\.get_by_/i,
  /\bxpath\s*[=:]/i,
  /\bcss\s*selector/i,
  /#[a-zA-Z][\w-]*/,
  /\bact-[a-z0-9._-]+\b/i,
  /\bloc-[a-z0-9._-]+\b/i,
  /\bref:\s*["'][a-z0-9]+["']/i,
];

const FORBIDDEN_OUTPUT = [
  "environment.py",
  "behave.ini",
  "requirements.txt",
];

function loadJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function sha256File(path) {
  const buf = readFileSync(path);
  return createHash("sha256").update(buf).digest("hex");
}

function parseArgs(argv) {
  const out = { outputDir: null, manifest: "handoff.json", discovery: null };
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--manifest" && argv[i + 1]) {
      out.manifest = argv[++i];
    } else if (argv[i] === "--discovery" && argv[i + 1]) {
      out.discovery = resolve(argv[++i]);
    } else if (!argv[i].startsWith("--")) {
      positional.push(argv[i]);
    }
  }
  if (positional[0]) out.outputDir = resolve(positional[0]);
  return out;
}

function listFeatureFiles(dir) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".feature"))
    .sort();
}

function parseFeatureContent(text, filePath, errors) {
  const lines = text.split(/\r?\n/);
  let provenanceCount = 0;
  let hasDomainTag = false;
  let hasRule = false;
  const scenarioTags = [];

  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith("#")) {
      if (/Provenance:\s*discoveryRun=/i.test(t)) provenanceCount++;
      continue;
    }
    if (t.startsWith("Rule:")) hasRule = true;
    if (t.startsWith("@")) {
      const tags = t.split(/\s+/).filter((x) => x.startsWith("@"));
      for (const tag of tags) {
        if (DOMAIN_TAG_RE.test(tag)) hasDomainTag = true;
        scenarioTags.push({ file: filePath, tag });
      }
    }
  }

  if (provenanceCount !== 1) {
    errors.push(`structure: ${filePath} must have exactly one provenance comment (found ${provenanceCount})`);
  }
  if (!hasDomainTag) {
    errors.push(`structure: ${filePath} missing @domain_* feature tag`);
  }
  if (hasRule) {
    errors.push(`structure: ${filePath} must not contain Rule:`);
  }

  return { scenarioTags, stepCount: countGherkinSteps(lines) };
}

function countGherkinSteps(lines) {
  let n = 0;
  for (const line of lines) {
    const t = line.trim();
    if (/^(Given|When|Then|And|But)\s+/i.test(t)) n++;
  }
  return n;
}

function validateTagsPerScenario(content, filePath, errors) {
  const blocks = content.split(/\n\s*\n/);
  for (const block of blocks) {
    const tagLines = block
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.startsWith("@"));
    if (!tagLines.length) continue;
    const isScenario = /^\s*Scenario(?: Outline)?:/m.test(block);
    if (!isScenario) continue;
    const tags = tagLines.join(" ").split(/\s+/).filter((t) => t.startsWith("@"));
    if (tags.length > 5) {
      errors.push(`tags: ${filePath} scenario exceeds 5 tags`);
    }
    for (const tag of tags) {
      if (DOMAIN_TAG_RE.test(tag)) continue;
      const name = tag.slice(1);
      if (!TAG_ALLOWLIST.has(name)) {
        errors.push(`tags: ${filePath} disallowed tag ${tag}`);
      }
    }
  }
}

function scanSecrets(text, filePath, errors) {
  for (const re of SECRET_PATTERNS) {
    if (re.test(text)) {
      errors.push(`secrets: ${filePath} matched ${re}`);
    }
  }
}

function scanHygiene(text, filePath, errors) {
  const stepLines = text
    .split(/\r?\n/)
    .filter((l) => /^\s*(Given|When|Then|And|But)\s+/i.test(l));
  const blob = stepLines.join("\n");
  for (const re of HYGIENE_PATTERNS) {
    if (re.test(blob)) {
      errors.push(`hygiene: ${filePath} step text matched ${re}`);
    }
  }
}

function behaveParse(featurePath, results) {
  const py = spawnSync("python", ["-c", "import behave"], { encoding: "utf8" });
  if (py.status !== 0) {
    results.push({ check: "gherkin_parse", status: "SKIPPED", reason: "Behave is not installed" });
    return;
  }
  const cmd = `from behave.parser import parse_file; parse_file(r'${featurePath.replace(/\\/g, "\\\\")}'); print('OK')`;
  const run = spawnSync("python", ["-c", cmd], { encoding: "utf8" });
  if (run.status === 0) {
    results.push({ check: `gherkin_parse:${featurePath}`, status: "PASSED" });
  } else {
    results.push({
      check: `gherkin_parse:${featurePath}`,
      status: "FAILED",
      reason: run.stderr || run.stdout,
    });
  }
}

function checkForbiddenOutputs(dir, errors) {
  const entries = readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    if (FORBIDDEN_OUTPUT.includes(e.name)) {
      errors.push(`boundary: forbidden file ${e.name}`);
    }
    if (e.name === "steps" && e.isDirectory()) {
      errors.push("boundary: forbidden directory steps/");
    }
    if (e.name.endsWith(".py")) {
      errors.push(`boundary: forbidden file ${e.name}`);
    }
  }
}

function main() {
  const { outputDir, manifest, discovery } = parseArgs(process.argv.slice(2));
  if (!outputDir || !existsSync(outputDir)) {
    console.error("Usage: node verify-features.mjs <absolute-output-dir> [--manifest handoff.json] [--discovery path]");
    process.exit(2);
  }

  const results = [];
  const errors = [];
  const featureFiles = listFeatureFiles(outputDir);
  let totalSteps = 0;

  for (const f of featureFiles) {
    const fp = join(outputDir, f);
    const content = readFileSync(fp, "utf8");
    const parsed = parseFeatureContent(content, f, errors);
    totalSteps += parsed.stepCount;
    validateTagsPerScenario(content, f, errors);
    scanSecrets(content, f, errors);
    scanHygiene(content, f, errors);
    behaveParse(fp, results);
  }

  checkForbiddenOutputs(outputDir, errors);

  let manifestData = null;
  const manifestPath = join(outputDir, manifest);
  if (existsSync(manifestPath)) {
    manifestData = loadJson(manifestPath);
    const wf = manifestData.counts?.workflowsIncluded;
    const ff = manifestData.counts?.featureFiles ?? featureFiles.length;
    const sc = manifestData.counts?.scenarios;
    const st = manifestData.counts?.gherkinSteps;
    if (wf != null && ff !== wf) {
      errors.push(`counts: feature files ${ff} != workflows included ${wf}`);
    }
    if (st != null && st !== totalSteps) {
      errors.push(`counts: gherkin steps ${totalSteps} != manifest ${st}`);
    }
    const matrixRows = manifestData.traceability
      ? Object.keys(manifestData.traceability).length
      : 0;
    if (st != null && matrixRows !== st) {
      errors.push(`counts: traceability rows ${matrixRows} != gherkin steps ${st}`);
    }
    if (sc != null) {
      let genScenarios = 0;
      for (const f of featureFiles) {
        const fc = readFileSync(join(outputDir, f), "utf8");
        genScenarios += (fc.match(/^\s*Scenario(?: Outline)?:/gm) || []).length;
      }
      if (genScenarios !== sc) {
        errors.push(`counts: scenarios ${genScenarios} != manifest ${sc}`);
      }
    }
  } else {
    results.push({ check: "manifest", status: "SKIPPED", reason: "handoff.json missing" });
  }

  if (discovery && existsSync(discovery)) {
    const current = sha256File(discovery);
    const expected = manifestData?.sourceIntegrity?.discoveryJsonSha256;
    if (expected && current !== expected) {
      errors.push("source_integrity: discovery.json was modified after authoring started");
      results.push({ check: "source_integrity", status: "FAILED" });
    } else if (expected) {
      results.push({ check: "source_integrity", status: "PASSED" });
    } else {
      results.push({ check: "source_integrity", status: "SKIPPED", reason: "no hash in manifest" });
    }
  } else {
    results.push({ check: "source_integrity", status: "SKIPPED", reason: "discovery path not provided" });
  }

  const structuralFailed = errors.length > 0;
  results.push({
    check: "structure_tags_hygiene_secrets_boundary",
    status: structuralFailed ? "FAILED" : "PASSED",
  });

  const report = {
    ranAt: new Date().toISOString(),
    passed: !structuralFailed && !results.some((r) => r.status === "FAILED"),
    results,
    errors,
  };

  if (process.argv.includes("--json-out")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const r of results) {
      console.log(`${r.check}: ${r.status}${r.reason ? ` (${r.reason})` : ""}`);
    }
    if (errors.length) {
      console.error("Errors:");
      for (const e of errors) console.error(`  - ${e}`);
    }
  }

  process.exit(report.passed ? 0 : 1);
}

main();
