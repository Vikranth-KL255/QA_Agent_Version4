#!/usr/bin/env node

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { resolveApplicationName, writeExecutionReport } from "./execution-report.mjs";
import { getSensitiveValues, redactDiagnosticData, redactDiagnosticText } from "./self-healing.mjs";
import {
  DEFAULT_ENVIRONMENT,
  resolveEnvironment,
  resolveEnvironmentCredentials,
  sanitizeReportUrl,
  validateEnvironmentName,
} from "./environment-config.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stepsFile = join(projectRoot, "qa-engine", "gherkin-steps.mjs");
const cucumberBin = join(projectRoot, "node_modules", "@cucumber", "cucumber", "bin", "cucumber-js");
const projectConfigPath = join(projectRoot, "project-config", "qa.config.json");
dotenv.config({ path: join(projectRoot, ".env.local"), quiet: true });

function configuredSelfHealing() {
  if (!existsSync(projectConfigPath)) return {};
  const config = JSON.parse(readFileSync(projectConfigPath, "utf8"));
  return config.selfHealing || {};
}

function configuredUsernames() {
  const values = [];
  for (const configPath of [
    join(projectRoot, "project-config", "qa.config.json"),
    join(projectRoot, "qa.config.local.json"),
  ]) {
    if (!existsSync(configPath)) continue;
    const config = JSON.parse(readFileSync(configPath, "utf8"));
    if (typeof config.authentication?.username === "string") values.push(config.authentication.username);
  }
  return values;
}

function forwardRedacted(source, destination, sensitiveValues) {
  let buffer = "";
  const keepLength = Math.max(512, ...sensitiveValues.map((value) => value.length));
  source.setEncoding("utf8");
  source.on("data", (chunk) => {
    const combined = buffer + chunk;
    const emitLength = Math.max(0, combined.length - keepLength);
    if (emitLength) destination.write(redactDiagnosticText(combined.slice(0, emitLength), sensitiveValues));
    buffer = combined.slice(emitLength);
  });
  source.on("end", () => {
    if (buffer) destination.write(redactDiagnosticText(buffer, sensitiveValues));
  });
}

function sanitizeCucumberOutput(runDir, sensitiveValues) {
  const cucumberPath = join(runDir, "cucumber.json");
  if (!existsSync(cucumberPath)) return;
  const raw = readFileSync(cucumberPath, "utf8").trim();
  if (!raw) return;
  const parsed = JSON.parse(raw);
  writeFileSync(cucumberPath, `${JSON.stringify(redactDiagnosticData(parsed, sensitiveValues), null, 2)}\n`);
}

function reportUrl(url) {
  const sanitized = new URL(url);
  sanitized.username = "";
  sanitized.password = "";
  sanitized.search = "";
  sanitized.hash = "";
  return sanitized.toString();
}

function usage() {
  console.log(`Run Gherkin features with Playwright

Usage:
  npm run gherkin -- [--env <name>] [--url <application-url>] <feature-or-directory> [options]

Options:
  --env <name>            qa, staging, or production (default: qa)
  --url <url>             Override the selected environment's baseUrl
  --storage-state <file>  Use an approved Playwright storage state for auth
  --headed                Show the browser while running
  --tags <expression>     Cucumber tag expression (default: "not @manual and not @wip")
  --include-manual        Also run @manual and @wip scenarios
  --parallel <n>          Run scenarios in n parallel workers (default: 1)
  --self-heal             Shortcut for --self-healing-mode safe-auto
  --self-healing-mode <mode> off | observe | safe-auto | approval-required
  --self-healing-min-confidence <0..1> Minimum confidence required by safe-auto
  --self-healing-provider <file> Optional final-fallback MCP provider module
`);
}

const DEFAULT_TAGS = "not @manual and not @wip";

function parseArgs(args) {
  let url;
  let environmentName = DEFAULT_ENVIRONMENT;
  let featurePath;
  let storageState;
  let headed = false;
  const healingDefaults = configuredSelfHealing();
  let selfHealingMode = healingDefaults.mode || "off";
  let selfHealingMinConfidence = healingDefaults.minConfidence ?? 0.72;
  let selfHealingProvider = healingDefaults.provider || "";
  let selfHealingRedactSelectors = healingDefaults.redactSelectors || [];
  let tags = DEFAULT_TAGS;
  let parallel = 1;

  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--url") url = args[++index];
    else if (value === "--env") {
      environmentName = args[++index];
      if (!environmentName) throw new Error("--env requires a value: qa, staging, or production.");
    }
    else if (value === "--parallel") parallel = Number(args[++index]);
    else if (value === "--storage-state") storageState = args[++index];
    else if (value === "--headed") headed = true;
    else if (value === "--self-heal") selfHealingMode = "safe-auto";
    else if (value === "--self-healing-mode") selfHealingMode = args[++index];
    else if (value === "--self-healing-min-confidence") selfHealingMinConfidence = Number(args[++index]);
    else if (value === "--self-healing-provider") selfHealingProvider = args[++index];
    else if (value === "--tags") tags = args[++index];
    else if (value === "--include-manual") tags = "";
    else if (!featurePath) featurePath = value;
    else throw new Error(`Unknown option or extra path: ${value}`);
  }

  environmentName = validateEnvironmentName(environmentName);
  const environment = resolveEnvironment(environmentName);
  const targetUrl = url || environment.baseUrl;
  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error("The selected environment baseUrl or --url override must be a valid HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
    throw new Error("The target URL must use http or https and must not contain embedded credentials.");
  }
  const credentials = resolveEnvironmentCredentials(environment);
  if (!featurePath) throw new Error("A .feature file or feature directory is required.");
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > 16) throw new Error("--parallel must be an integer from 1 to 16.");
  if (!["off", "observe", "safe-auto", "approval-required"].includes(selfHealingMode)) {
    throw new Error("--self-healing-mode must be off, observe, safe-auto, or approval-required.");
  }
  if (!Number.isFinite(selfHealingMinConfidence) || selfHealingMinConfidence < 0 || selfHealingMinConfidence > 1) {
    throw new Error("--self-healing-min-confidence must be between 0 and 1.");
  }
  if (!Array.isArray(selfHealingRedactSelectors) ||
    selfHealingRedactSelectors.some((selector) => typeof selector !== "string" || !selector.trim())) {
    throw new Error("selfHealing.redactSelectors must be an array of non-empty CSS selectors.");
  }

  const resolvedFeaturePath = resolve(projectRoot, featurePath);
  if (!existsSync(resolvedFeaturePath)) {
    throw new Error(`Feature path was not found: ${resolvedFeaturePath}`);
  }
  const resolvedStorageState = storageState ? resolve(projectRoot, storageState) : "";
  if (resolvedStorageState && !existsSync(resolvedStorageState)) {
    throw new Error(`Storage state was not found: ${resolvedStorageState}`);
  }
  const resolvedSelfHealingProvider = selfHealingProvider ? resolve(projectRoot, selfHealingProvider) : "";
  if (resolvedSelfHealingProvider && !existsSync(resolvedSelfHealingProvider)) {
    throw new Error(`Self-healing provider was not found: ${resolvedSelfHealingProvider}`);
  }

  return {
    url: parsedUrl.toString(),
    environmentName,
    credentialSources: environment.credentials,
    credentials,
    headless: headed ? false : environment.browser?.headless ?? true,
    featurePath: resolvedFeaturePath,
    storageState: resolvedStorageState,
    headed,
    selfHealingMode,
    selfHealingMinConfidence,
    selfHealingProvider: resolvedSelfHealingProvider,
    selfHealingRedactSelectors,
    tags,
    parallel,
  };
}

function main(args) {
  if (!args.length || args.includes("--help")) {
    usage();
    return;
  }

  const config = parseArgs(args);
  console.log(`Environment: ${config.environmentName}`);
  const sensitiveValues = getSensitiveValues([
    ...configuredUsernames(),
    config.credentials.username,
    config.credentials.password,
  ]);
  // Runs started in the same second (for example concurrent pipelines) get a numeric suffix;
  // a non-recursive mkdir fails atomically when another run already claimed the name.
  const baseRunId = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-");
  mkdirSync(join(projectRoot, "qa-runs"), { recursive: true });
  let runId = baseRunId;
  for (let n = 2; ; n += 1) {
    try {
      mkdirSync(join(projectRoot, "qa-runs", runId));
      break;
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      runId = `${baseRunId}-${n}`;
    }
  }
  const runDir = join(projectRoot, "qa-runs", runId);
  const runMeta = {
    runId,
    applicationName: resolveApplicationName(config.url),
    url: redactDiagnosticText(reportUrl(config.url), sensitiveValues),
    environmentName: config.environmentName,
    baseUrl: sanitizeReportUrl(config.url),
    credentialSources: {
      usernameEnv: config.credentialSources.usernameEnv,
      passwordEnv: config.credentialSources.passwordEnv,
    },
    features: relative(projectRoot, config.featurePath).replace(/\\/g, "/"),
    tags: config.tags,
    parallel: config.parallel,
    selfHealingEnabled: config.selfHealingMode !== "off",
    selfHealingMode: config.selfHealingMode,
    selfHealingMinConfidence: config.selfHealingMinConfidence,
    startedAt: new Date().toISOString(),
  };
  writeFileSync(join(runDir, "run.json"), JSON.stringify(runMeta, null, 2));

  const cucumberArgs = [cucumberBin, "--require", stepsFile, config.featurePath];
  // Relative to cwd: an absolute Windows path's drive-letter colon breaks Cucumber's "format:path" parsing.
  const jsonOutput = relative(projectRoot, join(runDir, "cucumber.json")).replace(/\\/g, "/");
  cucumberArgs.push("--format", "progress", "--format", `json:${jsonOutput}`);
  if (config.tags) cucumberArgs.push("--tags", config.tags);
  if (config.parallel > 1) cucumberArgs.push("--parallel", String(config.parallel));
  const child = spawn(
    process.execPath,
    cucumberArgs,
    {
      cwd: projectRoot,
      stdio: ["inherit", "pipe", "pipe"],
      shell: false,
      env: {
        ...process.env,
        QA_BASE_URL: config.url,
        QA_ENV: config.environmentName,
        QA_STORAGE_STATE: config.storageState,
        QA_HEADED: config.headless ? "false" : "true",
        QA_SELF_HEALING_MODE: config.selfHealingMode,
        QA_SELF_HEALING_MIN_CONFIDENCE: String(config.selfHealingMinConfidence),
        QA_SELF_HEALING_PROVIDER: config.selfHealingProvider,
        QA_SELF_HEALING_REDACT_SELECTORS: JSON.stringify(config.selfHealingRedactSelectors),
        QA_RUN_DIR: runDir,
      },
    }
  );
  forwardRedacted(child.stdout, process.stdout, sensitiveValues);
  forwardRedacted(child.stderr, process.stderr, sensitiveValues);

  child.on("error", (error) => {
    console.error(`Unable to start Cucumber: ${redactDiagnosticText(error.message, sensitiveValues)}`);
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    process.exitCode = signal ? 1 : code ?? 1;
    try {
      sanitizeCucumberOutput(runDir, sensitiveValues);
    } catch (error) {
      console.error(`Unable to sanitize Cucumber results: ${redactDiagnosticText(error.message, sensitiveValues)}`);
      process.exitCode = 1;
    }
    writeFileSync(
      join(runDir, "run.json"),
      JSON.stringify({ ...runMeta, finishedAt: new Date().toISOString(), exitCode: process.exitCode }, null, 2)
    );
    try {
      const { htmlPath, reportPath } = writeExecutionReport(runDir);
      console.log(`\nBrowser report: ${relative(projectRoot, htmlPath)}`);
      console.log(`Markdown report: ${relative(projectRoot, reportPath)}`);
    } catch (error) {
      console.error(`Unable to write the execution report: ${error.message}`);
    }
  });
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Gherkin runner error: ${error.message}`);
  console.error("Run `npm run gherkin -- --help` for usage.");
  process.exitCode = 1;
}