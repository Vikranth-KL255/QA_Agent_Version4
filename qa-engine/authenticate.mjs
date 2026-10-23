#!/usr/bin/env node

import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { DEFAULT_ENVIRONMENT, resolveEnvironment, resolveEnvironmentCredentials, validateEnvironmentName } from "./environment-config.mjs";
import { submitNativeLogin } from "./login.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  console.log(`Authenticate a browser session for later discovery or test execution

Usage:
  npm run auth -- --env qa --storage-state qa-runs/<name>.json

Options:
  --env <name>            qa, staging, or production (default: qa)
  --config <file>         Environment matrix JSON file (default: project-config/environments.json)
  --url <url>             Override the selected environment's baseUrl
  --storage-state <file>  Explicitly save the authenticated session
  --headed                Show the browser during authentication
  --headless              Run without showing the browser

Credentials are read only from the selected environment's credential environment
variables and are never printed. A .env.local file is loaded when present.
`);
}

function valueAfter(args, option) {
  const index = args.indexOf(option);
  return index === -1 ? "" : args[index + 1];
}

function parseArgs(args) {
  if (!args.length || args.includes("--help")) return null;
  const environmentIndex = args.indexOf("--env");
  const environmentArgument = environmentIndex === -1 ? DEFAULT_ENVIRONMENT : args[environmentIndex + 1];
  if (!environmentArgument) throw new Error("--env requires a value: qa, staging, or production.");
  const environmentName = validateEnvironmentName(environmentArgument);
  const environment = resolveEnvironment(environmentName, valueAfter(args, "--config") || undefined);
  const url = valueAfter(args, "--url") || environment.baseUrl;
  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new Error("The selected environment baseUrl or --url override must be a valid HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
    throw new Error("The target URL must use http or https and must not contain embedded credentials.");
  }

  const storageState = valueAfter(args, "--storage-state");
  const credentials = resolveEnvironmentCredentials(environment);
  const browserHeadless = args.includes("--headless")
    ? true
    : args.includes("--headed")
      ? false
      : environment.browser?.headless ?? false;
  return {
    url: parsedUrl.toString(),
    ...credentials,
    environmentName,
    storageState: storageState ? resolve(projectRoot, storageState) : "",
    headless: browserHeadless,
  };
}

async function authenticate(config) {
  if (!config.username || !config.password) {
    throw new Error("The selected environment must provide username and password environment-variable references.");
  }

  console.log(`Environment: ${config.environmentName}`);
  const browser = await chromium.launch({ headless: config.headless });
  const page = await browser.newPage();
  try {
    await page.goto(config.url, { waitUntil: "domcontentloaded" });
    await submitNativeLogin(page, config);

    if (config.storageState) {
      mkdirSync(dirname(config.storageState), { recursive: true });
      await page.context().storageState({ path: config.storageState });
      console.log(`Authenticated session saved to ${config.storageState}`);
    } else {
      console.log("Authentication succeeded; no session was persisted.");
    }
  } finally {
    await browser.close();
  }
}

try {
  const config = parseArgs(process.argv.slice(2));
  if (!config) usage();
  else await authenticate(config);
} catch (error) {
  console.error(`Authentication error: ${error.message}`);
  process.exitCode = 1;
}