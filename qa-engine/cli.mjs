#!/usr/bin/env node

import { existsSync, mkdirSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runsRoot = join(projectRoot, "qa-runs");
const playwrightCli = join(projectRoot, "node_modules", "playwright", "cli.js");

function printUsage() {
  console.log(`Universal QA engine

Usage:
  npm run record -- <url> [--name <recording-name>]
  npm run replay -- <recorded-test.js>

Examples:
  npm run record -- https://example.com --name login-flow
  npm run replay -- qa-runs/2026-01-01T120000Z-login-flow/recorded-test.js

The recorder opens a browser and waits while you perform the workflow. Close
the browser when the recording is complete. Recorded files are saved below
qa-runs/ and can be reviewed before replaying.
`);
}

function requireUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Invalid URL: ${value}`);
  }

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error("The target URL must use http or https.");
  }

  return url.toString();
}

function timestamp() {
  return new Date().toISOString().replace(/[-:.]/g, "").replace("Z", "Z");
}

function safeName(value) {
  const name = value?.trim().replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return name || "recording";
}

function parseRecordArgs(args) {
  const url = requireUrl(args[0]);
  let name = "recording";

  for (let index = 1; index < args.length; index += 1) {
    if (args[index] === "--name") {
      name = safeName(args[index + 1]);
      index += 1;
    } else {
      throw new Error(`Unknown record option: ${args[index]}`);
    }
  }

  return { url, name };
}

function runPlaywright(args) {
  if (!existsSync(playwrightCli)) {
    throw new Error("Playwright is not installed. Run npm install first.");
  }
  const child = spawn(process.execPath, [playwrightCli, ...args], {
    cwd: projectRoot,
    stdio: "inherit",
    shell: false,
  });

  child.on("error", (error) => {
    console.error(`Unable to start Playwright: ${error.message}`);
    process.exitCode = 1;
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      console.error(`Playwright stopped by ${signal}.`);
      process.exitCode = 1;
    } else {
      process.exitCode = code ?? 1;
    }
  });
}

function record(args) {
  const { url, name } = parseRecordArgs(args);
  const runDirectory = join(runsRoot, `${timestamp()}-${name}`);
  mkdirSync(runDirectory, { recursive: true });
  const outputFile = join(runDirectory, "recorded-test.js");

  console.log(`Recording ${url}`);
  console.log(`Output: ${outputFile}`);
  runPlaywright(["codegen", "--target", "playwright-test", "--output", outputFile, url]);
}

function replay(args) {
  if (args.length !== 1) {
    throw new Error("Replay expects exactly one recorded test file.");
  }

  const testFile = resolve(projectRoot, args[0]);
  if (extname(testFile) !== ".js" && extname(testFile) !== ".ts") {
    throw new Error("Replay expects a .js or .ts Playwright test file.");
  }
  if (!existsSync(testFile)) {
    throw new Error(`Recorded test was not found: ${testFile}`);
  }

  console.log(`Replaying ${testFile}`);
  runPlaywright(["test", testFile]);
}

const [operation, ...args] = process.argv.slice(2);

try {
  if (!operation || operation === "help" || operation === "--help") {
    printUsage();
  } else if (operation === "record") {
    record(args);
  } else if (operation === "replay") {
    replay(args);
  } else {
    throw new Error(`Unknown operation: ${operation}`);
  }
} catch (error) {
  console.error(`QA engine error: ${error.message}`);
  console.error("Run `npm run qa -- help` for usage.");
  process.exitCode = 1;
}