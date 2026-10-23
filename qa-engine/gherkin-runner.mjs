#!/usr/bin/env node

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveApplicationName, writeExecutionReport } from "./execution-report.mjs";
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

function usage() {
  console.log(`Run Gherkin features with Playwright

Usage:
  npm run gherkin -- [--env <name>] [--url <application-url>] <feature-or-directory> [options]

Options:
  --env <name>            qa, staging, or production (default: qa)
  --url <url>             Override the selected environment baseUrl
  --storage-state <file>  Use an approved Playwright storage state for auth
  --headed                Show the browser while running
  --tags <expression>     Cucumber tag expression (default: "not @manual and not @wip")
  --include-manual        Also run @manual and @wip scenarios
  --parallel <n>          Run scenarios in n parallel workers (default: 1)
`);
}

const DEFAULT_TAGS = "not @manual and not @wip";

function parseArgs(args) {
  let url;
  let environmentName = DEFAULT_ENVIRONMENT;
  let featurePath;
  let storageState;
  let headed = false;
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
  resolveEnvironmentCredentials(environment);
  if (!featurePath) throw new Error("A .feature file or feature directory is required.");
  if (!Number.isInteger(parallel) || parallel < 1 || parallel > 16) throw new Error("--parallel must be an integer from 1 to 16.");

  const resolvedFeaturePath = resolve(projectRoot, featurePath);
  if (!existsSync(resolvedFeaturePath)) {
    throw new Error(`Feature path was not found: ${resolvedFeaturePath}`);
  }
  const resolvedStorageState = storageState ? resolve(projectRoot, storageState) : "";
  if (resolvedStorageState && !existsSync(resolvedStorageState)) {
    throw new Error(`Storage state was not found: ${resolvedStorageState}`);
  }

  return {
    url: parsedUrl.toString(),
    environmentName,
    credentialSources: environment.credentials,
    headless: headed ? false : environment.browser?.headless ?? true,
    featurePath: resolvedFeaturePath,
    storageState: resolvedStorageState,
    headed,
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
    url: sanitizeReportUrl(config.url),
    environmentName: config.environmentName,
    baseUrl: sanitizeReportUrl(config.url),
    credentialSources: {
      usernameEnv: config.credentialSources.usernameEnv,
      passwordEnv: config.credentialSources.passwordEnv,
    },
    features: relative(projectRoot, config.featurePath).replace(/\\/g, "/"),
    tags: config.tags,
    parallel: config.parallel,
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
      stdio: "inherit",
      shell: false,
      env: {
        ...process.env,
        QA_BASE_URL: config.url,
        QA_ENV: config.environmentName,
        QA_STORAGE_STATE: config.storageState,
        QA_HEADED: config.headless ? "false" : "true",
        QA_RUN_DIR: runDir,
      },
    }
  );

  child.on("error", (error) => {
    console.error(`Unable to start Cucumber: ${error.message}`);
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    process.exitCode = signal ? 1 : code ?? 1;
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