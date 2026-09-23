#!/usr/bin/env node

import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const stepsFile = join(projectRoot, "qa-engine", "gherkin-steps.mjs");

function usage() {
  console.log(`Run Gherkin features with Playwright

Usage:
  npm run gherkin -- --url <application-url> <feature-or-directory> [options]

Options:
  --storage-state <file>  Use an approved Playwright storage state for auth
  --headed                Show the browser while running
`);
}

function parseArgs(args) {
  let url;
  let featurePath;
  let storageState;
  let headed = false;

  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--url") url = args[++index];
    else if (value === "--storage-state") storageState = args[++index];
    else if (value === "--headed") headed = true;
    else if (!featurePath) featurePath = value;
    else throw new Error(`Unknown option or extra path: ${value}`);
  }

  if (!url) throw new Error("--url is required.");
  const parsedUrl = new URL(url);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("The target URL must use http or https.");
  }
  if (!featurePath) throw new Error("A .feature file or feature directory is required.");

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
  };
}

function main(args) {
  if (!args.length || args.includes("--help")) {
    usage();
    return;
  }

  const config = parseArgs(args);
  const command = process.platform === "win32" ? "npx.cmd" : "npx";
  const child = spawn(
    command,
    ["cucumber-js", "--require", stepsFile, "--publish-quiet", config.featurePath],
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