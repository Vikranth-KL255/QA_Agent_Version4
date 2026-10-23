#!/usr/bin/env node

import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { resolveCredentials } from "./login.mjs";
import {
  DEFAULT_ENVIRONMENT,
  resolveEnvironment,
  sanitizeReportUrl,
  validateEnvironmentName,
} from "./environment-config.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  console.log(`Run a read-only Playwright URL smoke check

Usage:
  npm run test -- [--env qa|staging|production] [--url <override>]

Options:
  --env <name>  Environment to test (default: qa)
  --url <url>   Override the selected environment's baseUrl
  --headed      Show the browser
  --headless    Run the browser headlessly
`);
}

function parseArgs(args) {
  if (args.includes("--help")) return null;
  let environmentName = DEFAULT_ENVIRONMENT;
  let urlOverride = "";
  let headless;

  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if (value === "--env") {
      environmentName = args[++index];
      if (!environmentName) throw new Error("--env requires a value: qa, staging, or production.");
    } else if (value === "--url") {
      urlOverride = args[++index];
      if (!urlOverride) throw new Error("--url requires a URL.");
    } else if (value === "--headed") {
      headless = false;
    } else if (value === "--headless") {
      headless = true;
    } else {
      throw new Error(`Unknown option: ${value}`);
    }
  }

  environmentName = validateEnvironmentName(environmentName);
  const environment = resolveEnvironment(environmentName);
  const targetUrl = urlOverride || environment.baseUrl;
  let url;
  try {
    url = new URL(targetUrl);
  } catch {
    throw new Error("The selected environment baseUrl or --url override must be a valid HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("The target URL must use http or https and must not contain embedded credentials.");
  }
  const { usernameEnv, passwordEnv } = resolveCredentials(environment);

  return {
    environmentName,
    url: url.toString(),
    credentialSources: { usernameEnv, passwordEnv },
    headless: headless ?? environment.browser?.headless ?? true,
  };
}

function createRunDirectory(environmentName) {
  const baseRunId = `${environmentName}-smoke-${new Date().toISOString().replace(/[-:.TZ]/g, "")}`;
  const runsDirectory = join(projectRoot, "qa-runs");
  mkdirSync(runsDirectory, { recursive: true });
  for (let suffix = 1; ; suffix += 1) {
    const runId = suffix === 1 ? baseRunId : `${baseRunId}-${suffix}`;
    const runDir = join(runsDirectory, runId);
    if (existsSync(runDir)) continue;
    mkdirSync(runDir);
    return { runId, runDir };
  }
}

function writeSmokeReport(runDir, metadata) {
  const credentialSources = [
    metadata.credentialSources.usernameEnv,
    metadata.credentialSources.passwordEnv,
  ].join(", ");
  const report = [
    "# Environment Smoke Report",
    "",
    `- Result: ${metadata.status}`,
    `- Environment: ${metadata.environmentName}`,
    `- Base URL: ${metadata.baseUrl}`,
    `- Credential sources: ${credentialSources}`,
    `- HTTP status: ${metadata.httpStatus ?? "not received"}`,
    `- Started: ${metadata.startedAt}`,
    `- Finished: ${metadata.finishedAt}`,
    ...(metadata.failureReason ? [`- Failure: ${metadata.failureReason}`] : []),
    "",
  ].join("\n");
  writeFileSync(join(runDir, "SMOKE_REPORT.md"), report);
  writeFileSync(join(runDir, "run.json"), `${JSON.stringify(metadata, null, 2)}\n`);
}

async function runSmokeTest(config) {
  const { runId, runDir } = createRunDirectory(config.environmentName);
  const credentialSources = config.credentialSources;
  const safeBaseUrl = sanitizeReportUrl(config.url);
  const startedAt = new Date().toISOString();
  let browser;
  let page;
  let httpStatus = null;
  let failureReason = "";

  console.log(`Environment: ${config.environmentName}`);
  console.log(`Base URL: ${safeBaseUrl}`);
  console.log(`Credential sources: ${credentialSources.usernameEnv}, ${credentialSources.passwordEnv}`);

  try {
    browser = await chromium.launch({ headless: config.headless });
    page = await browser.newPage();
    const response = await page.goto(config.url, { waitUntil: "domcontentloaded", timeout: 60000 });
    assert.ok(response, "Navigation did not receive an HTTP response.");
    httpStatus = response.status();
    assert.ok(response.ok(), `Expected a successful HTTP response; received status ${httpStatus}.`);
  } catch (error) {
    failureReason = error?.name === "AssertionError"
      ? error.message
      : `Navigation failed (${error?.name || "Error"}).`;
  }
  try {
    await browser?.close();
  } catch (error) {
    failureReason = failureReason || `Browser cleanup failed (${error?.name || "Error"}).`;
  }

  const metadata = {
    runId,
    test: "Environment URL smoke",
    environmentName: config.environmentName,
    baseUrl: safeBaseUrl,
    credentialSources,
    status: failureReason ? "FAILED" : "PASSED",
    httpStatus,
    failureReason,
    startedAt,
    finishedAt: new Date().toISOString(),
  };
  writeSmokeReport(runDir, metadata);
  console.log(`${metadata.status}: ${runDir}`);
  if (failureReason) process.exitCode = 1;
}

try {
  const config = parseArgs(process.argv.slice(2));
  if (!config) usage();
  else await runSmokeTest(config);
} catch (error) {
  console.error(`Environment smoke error: ${error.message}`);
  process.exitCode = 1;
}
