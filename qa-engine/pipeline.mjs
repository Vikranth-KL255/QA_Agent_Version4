#!/usr/bin/env node

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { DEFAULT_ENVIRONMENT, resolveEnvironment, validateEnvironmentName } from "./environment-config.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const discoveryValidator = join(projectRoot, "ui-workflow-discovery", "scripts", "validate-discovery.mjs");
const reportRenderer = join(projectRoot, "ui-workflow-discovery", "scripts", "render-report.mjs");
const featureGenerator = join(projectRoot, "gherkin-feature-authoring", "scripts", "generate-features.mjs");
const featureVerifier = join(projectRoot, "gherkin-feature-authoring", "scripts", "verify-features.mjs");
const gherkinRunner = join(projectRoot, "qa-engine", "gherkin-runner.mjs");

function usage() {
  console.log(`Validate and execute a discovered QA workflow

Usage:
  npm run pipeline -- [--env <name>] [--url <application-url>] --discovery <discovery.json> --features <feature-dir> [options]

Options:
  --env <name>            qa, staging, or production (default: qa)
  --url <url>             Override the selected environment's baseUrl
  --run                    Execute verified Gherkin features after validation
  --generate               Generate features from discovery.json before verification
  --storage-state <file>   Approved Playwright session for authenticated tests
  --headed                 Show the browser during Gherkin execution
  --self-heal              Shortcut for --self-healing-mode safe-auto
  --self-healing-mode <mode> off | observe | safe-auto | approval-required
  --self-healing-min-confidence <0..1>
  --self-healing-provider <file> Optional final-fallback MCP provider module
  --parallel <n>           Run scenarios in n parallel workers
  --tags <expression>      Cucumber tag expression (default: "not @manual and not @wip")
  --include-manual         Also run @manual and @wip scenarios
`);
}

function valueAfter(args, option) {
  const index = args.indexOf(option);
  return index === -1 ? "" : args[index + 1];
}

function parseArgs(args) {
  if (args.includes("--help") || !args.length) return null;
  const environmentOptionIndex = args.indexOf("--env");
  const environmentArgument = environmentOptionIndex === -1 ? DEFAULT_ENVIRONMENT : args[environmentOptionIndex + 1];
  if (!environmentArgument) throw new Error("--env requires a value: qa, staging, or production.");
  const environmentName = validateEnvironmentName(environmentArgument);
  const environment = resolveEnvironment(environmentName);
  const url = valueAfter(args, "--url");
  const discovery = valueAfter(args, "--discovery");
  const features = valueAfter(args, "--features");
  if (!discovery || !features) {
    throw new Error("--discovery and --features are required.");
  }
  let target;
  try {
    target = new URL(url || environment.baseUrl);
  } catch {
    throw new Error("The selected environment baseUrl or --url override must be a valid HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(target.protocol) || target.username || target.password) {
    throw new Error("The target URL must use http or https and must not contain embedded credentials.");
  }

  const config = {
    url: target.toString(),
    environmentName,
    discovery: resolve(projectRoot, discovery),
    features: resolve(projectRoot, features),
    run: args.includes("--run"),
    generate: args.includes("--generate"),
    headed: args.includes("--headed"),
    selfHeal: args.includes("--self-heal"),
    selfHealingMode: valueAfter(args, "--self-healing-mode"),
    selfHealingMinConfidence: valueAfter(args, "--self-healing-min-confidence"),
    selfHealingProvider: valueAfter(args, "--self-healing-provider"),
    storageState: valueAfter(args, "--storage-state"),
    parallel: valueAfter(args, "--parallel"),
    tags: valueAfter(args, "--tags"),
    includeManual: args.includes("--include-manual"),
  };
  if (!existsSync(config.discovery)) throw new Error(`Path was not found: ${config.discovery}`);
  if (!existsSync(config.features) && !config.generate) {
    throw new Error(`Path was not found: ${config.features}`);
  }
  if (config.storageState) {
    config.storageState = resolve(projectRoot, config.storageState);
    if (!existsSync(config.storageState)) throw new Error(`Storage state was not found: ${config.storageState}`);
  }
  if (config.selfHeal && !config.selfHealingMode) config.selfHealingMode = "safe-auto";
  if (config.selfHealingMode &&
    !["off", "observe", "safe-auto", "approval-required"].includes(config.selfHealingMode)) {
    throw new Error("--self-healing-mode must be off, observe, safe-auto, or approval-required.");
  }
  if (config.selfHealingMinConfidence) {
    const threshold = Number(config.selfHealingMinConfidence);
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      throw new Error("--self-healing-min-confidence must be between 0 and 1.");
    }
  }
  return config;
}

function runNode(script, args) {
  const result = spawnSync(process.execPath, [script, ...args], {
    cwd: projectRoot,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${script} failed with exit code ${result.status}.`);
}

function main(args) {
  const config = parseArgs(args);
  if (!config) {
    usage();
    return;
  }

  console.log("[1/3] Validating discovery bundle");
  runNode(discoveryValidator, [config.discovery]);
  console.log("[2/3] Rendering and verifying feature specifications");
  runNode(reportRenderer, [config.discovery, "--overwrite"]);
  if (config.generate) {
    runNode(featureGenerator, [config.discovery, "--output", config.features]);
  }
  runNode(featureVerifier, [config.features, "--manifest", "handoff.json", "--discovery", config.discovery]);

  if (!config.run) {
    console.log("[3/3] Execution skipped. Add --run to execute the Gherkin features.");
    return;
  }

  console.log("[3/3] Executing Gherkin features with Playwright");
  const runnerArgs = ["--env", config.environmentName, "--url", config.url, config.features];
  if (config.storageState) runnerArgs.push("--storage-state", config.storageState);
  if (config.headed) runnerArgs.push("--headed");
  if (config.selfHealingMode) runnerArgs.push("--self-healing-mode", config.selfHealingMode);
  if (config.selfHealingMinConfidence) runnerArgs.push("--self-healing-min-confidence", config.selfHealingMinConfidence);
  if (config.selfHealingProvider) runnerArgs.push("--self-healing-provider", config.selfHealingProvider);
  if (config.parallel) runnerArgs.push("--parallel", config.parallel);
  if (config.tags) runnerArgs.push("--tags", config.tags);
  if (config.includeManual) runnerArgs.push("--include-manual");
  runNode(gherkinRunner, runnerArgs);
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Pipeline error: ${error.message}`);
  process.exitCode = 1;
}