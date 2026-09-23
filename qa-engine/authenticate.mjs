#!/usr/bin/env node

import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import dotenv from "dotenv";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: resolve(projectRoot, ".env.local") });

function usage() {
  console.log(`Authenticate a browser session for later discovery or test execution

Usage:
  npm run auth -- --config qa.config.local.json --storage-state qa-runs/<name>.json

Options:
  --config <file>         Local JSON configuration file
  --url <url>             Override the URL from the configuration file
  --storage-state <file>  Explicitly save the authenticated session
  --headed                Show the browser during authentication (default)
  --headless              Run without showing the browser

The password is read from the environment variable named by passwordEnv and is
never printed. A .env.local file is loaded when present.
`);
}

function valueAfter(args, option) {
  const index = args.indexOf(option);
  return index === -1 ? "" : args[index + 1];
}

function readConfig(configPath) {
  if (!configPath) return {};
  const absolutePath = resolve(projectRoot, configPath);
  if (!existsSync(absolutePath)) throw new Error(`Configuration file was not found: ${absolutePath}`);
  try {
    return JSON.parse(readFileSync(absolutePath, "utf8"));
  } catch (error) {
    throw new Error(`Could not read configuration file: ${error.message}`);
  }
}

function parseArgs(args) {
  if (!args.length || args.includes("--help")) return null;
  const fileConfig = readConfig(valueAfter(args, "--config"));
  const url = valueAfter(args, "--url") || fileConfig.application?.url;
  if (!url) throw new Error("--url is required.");
  const parsedUrl = new URL(url);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("The target URL must use http or https.");
  }

  const storageState = valueAfter(args, "--storage-state");
  const authentication = fileConfig.authentication || {};
  const usernameEnv = authentication.usernameEnv || "QA_USERNAME";
  const passwordEnv = authentication.passwordEnv || "QA_PASSWORD";
  return {
    url: parsedUrl.toString(),
    username: authentication.username || process.env[usernameEnv] || "",
    password: process.env[passwordEnv] || "",
    storageState: storageState ? resolve(projectRoot, storageState) : "",
    headless: args.includes("--headless") && !args.includes("--headed"),
  };
}

async function firstVisible(candidates, description) {
  for (const candidate of candidates) {
    if ((await candidate.count()) > 0 && await candidate.first().isVisible()) {
      return candidate.first();
    }
  }
  throw new Error(`Could not find a visible ${description}.`);
}

async function authenticate(config) {
  if (!config.username || !config.password) {
    throw new Error("The configuration must provide a username and a password environment variable.");
  }

  const browser = await chromium.launch({ headless: config.headless });
  const page = await browser.newPage();
  try {
    await page.goto(config.url, { waitUntil: "domcontentloaded" });
    await page
      .getByRole("textbox", { name: /username|user name|email/i })
      .first()
      .waitFor({ state: "visible", timeout: 15000 });

    const username = await firstVisible(
      [
        page.getByLabel(/username|user name|email/i),
        page.getByRole("textbox", { name: /username|user name|email/i }),
        page.locator('input[autocomplete="username"]'),
        page.locator('input[type="email"]'),
      ],
      "username or email field"
    );
    const password = await firstVisible(
      [page.getByLabel(/password/i), page.locator('input[type="password"]')],
      "password field"
    );
    const submit = await firstVisible(
      [
        page.getByRole("button", { name: /log ?in|sign ?in|submit/i }),
        page.getByRole("link", { name: /log ?in|sign ?in/i }),
        page.locator('button[type="submit"], input[type="submit"]'),
      ],
      "login submit control"
    );

    await username.fill(config.username);
    await password.fill(config.password);
    await submit.click();

    await page.waitForLoadState("domcontentloaded").catch(() => {});
    await page.waitForTimeout(500);
    const passwordStillVisible = await page.locator('input[type="password"]').isVisible().catch(() => false);
    if (passwordStillVisible) {
      throw new Error("The login form is still visible. Credentials may be rejected or MFA may be required.");
    }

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