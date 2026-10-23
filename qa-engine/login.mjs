/**
 * Shared native-login helpers for discovery, authentication, and Gherkin steps.
 * No application-specific credentials, selectors, or routes are assumed.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  DEFAULT_ENVIRONMENT,
  resolveEnvironment,
  resolveEnvironmentCredentials,
} from "./environment-config.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: resolve(projectRoot, ".env.local"), quiet: true });

export const USERNAME_PATTERN = /username|user name|user id|login|email/i;
export const SUBMIT_PATTERN = /log ?in|sign ?in|submit|continue/i;

/**
 * Read the optional local configuration file without failing when absent.
 * @param {string} [configPath]
 */
export function readLocalConfig(configPath = "qa.config.local.json") {
  const absolutePath = resolve(projectRoot, configPath);
  if (!existsSync(absolutePath)) return {};
  try {
    return JSON.parse(readFileSync(absolutePath, "utf8"));
  } catch (error) {
    throw new Error(`Could not read configuration file ${absolutePath}: ${error.message}`);
  }
}

/**
 * Resolve the selected environment's credentials only from process environment variables.
 * @param {string | object} [environmentName]
 * @param {string} [configPath]
 */
export function resolveCredentials(environmentName = process.env.QA_ENV || DEFAULT_ENVIRONMENT, configPath) {
  const environment = typeof environmentName === "object"
    ? environmentName
    : resolveEnvironment(environmentName, configPath);
  return {
    ...resolveEnvironmentCredentials(environment),
    environmentName: environment.name,
    baseUrl: environment.baseUrl,
  };
}

async function firstVisible(candidates) {
  for (const candidate of candidates) {
    const count = await candidate.count().catch(() => 0);
    for (let index = 0; index < count; index += 1) {
      const item = candidate.nth(index);
      if (await item.isVisible().catch(() => false)) return item;
    }
  }
  return null;
}

/**
 * Locate a native login form on the current page.
 * @param {import("@playwright/test").Page} page
 * @returns {Promise<null | { username: any, password: any, submit: any }>}
 */
export async function findLoginForm(page) {
  // Labels also match containers such as <form aria-label="Login">; only fill real inputs.
  const inputs = page.locator("input, textarea");
  const password = await firstVisible([
    page.getByLabel(/password/i).and(inputs),
    page.locator('input[type="password"]'),
  ]);
  if (!password) return null;
  const username = await firstVisible([
    page.getByLabel(USERNAME_PATTERN).and(inputs),
    page.getByRole("textbox", { name: USERNAME_PATTERN }),
    page.getByPlaceholder(USERNAME_PATTERN),
    page.locator('input[autocomplete="username"], input[type="email"], input[name*="user" i], input[name*="login" i]'),
  ]);
  const submit = await firstVisible([
    page.getByRole("button", { name: SUBMIT_PATTERN }),
    page.locator('button[type="submit"], input[type="submit"]'),
  ]);
  if (!username || !submit) return null;
  return { username, password, submit };
}

/**
 * Wait until a login form is visible, or return null when none appears.
 * @param {import("@playwright/test").Page} page
 * @param {number} [timeout]
 */
export async function waitForLoginForm(page, timeout = 15000) {
  await page.locator('input[type="password"]').first().waitFor({ state: "visible", timeout }).catch(() => {});
  return findLoginForm(page);
}

/**
 * Whether a visible password field remains on the page.
 * @param {import("@playwright/test").Page} page
 */
export async function passwordFieldVisible(page) {
  const fields = page.locator('input[type="password"]');
  const count = await fields.count().catch(() => 0);
  for (let index = 0; index < count; index += 1) {
    if (await fields.nth(index).isVisible().catch(() => false)) return true;
  }
  return false;
}

/**
 * Submit a native login form and confirm the form disappears.
 * SSO, MFA, CAPTCHA, or rejected credentials leave the form visible and throw.
 * @param {import("@playwright/test").Page} page
 * @param {{ username: string, password: string }} credentials
 * @param {{ timeout?: number }} [options]
 */
export async function submitNativeLogin(page, credentials, options = {}) {
  if (!credentials.username || !credentials.password) {
    throw new Error("A username and password environment variable are required for native login.");
  }
  const form = await waitForLoginForm(page, options.timeout ?? 15000);
  if (!form) throw new Error("No native username/password form was found on the page.");
  await form.username.fill(credentials.username);
  await form.password.fill(credentials.password);
  await form.submit.click();
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  const deadline = Date.now() + (options.timeout ?? 30000);
  while (Date.now() < deadline) {
    if (!(await passwordFieldVisible(page))) {
      await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      return;
    }
    await page.waitForTimeout(250);
  }
  throw new Error("The login form is still visible. Credentials may be rejected or SSO/MFA may be required.");
}
