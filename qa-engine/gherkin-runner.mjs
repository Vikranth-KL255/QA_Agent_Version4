#!/usr/bin/env node

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stepsFile = join(projectRoot, "qa-engine", "gherkin-steps.mjs");
const cucumberBin = join(projectRoot, "node_modules", "@cucumber", "cucumber", "bin", "cucumber-js");

function usage() {
  console.log(`Run Gherkin features with Playwright

Usage:
  npm run gherkin -- --url <application-url> <feature-or-directory> [options]

Options:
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
  let featurePath;
  let storageState;
  let headed = false;
  let tags = DEFAULT_TAGS;
  let parallel = 1;

  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--url") url = args[++index];
    else if (value === "--parallel") parallel = Number(args[++index]);
    else if (value === "--storage-state") storageState = args[++index];
    else if (value === "--headed") headed = true;
    else if (value === "--tags") tags = args[++index];
    else if (value === "--include-manual") tags = "";
    else if (!featurePath) featurePath = value;
    else throw new Error(`Unknown option or extra path: ${value}`);
  }

  if (!url) throw new Error("--url is required.");
  const parsedUrl = new URL(url);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("The target URL must use http or https.");
  }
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
  const cucumberArgs = [cucumberBin, "--require", stepsFile, config.featurePath];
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
        QA_STORAGE_STATE: config.storageState,
        QA_HEADED: config.headed ? "true" : "false",
      },
    }
  );

  child.on("error", (error) => {
    console.error(`Unable to start Cucumber: ${error.message}`);
    process.exitCode = 1;
  });
  child.on("exit", (code, signal) => {
    process.exitCode = signal ? 1 : code ?? 1;
  });
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`Gherkin runner error: ${error.message}`);
  console.error("Run `npm run gherkin -- --help` for usage.");
  process.exitCode = 1;
}