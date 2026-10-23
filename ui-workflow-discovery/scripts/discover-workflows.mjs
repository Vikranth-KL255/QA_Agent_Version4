#!/usr/bin/env node

import { chromium } from "@playwright/test";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findLoginForm, resolveCredentials, submitNativeLogin } from "../../qa-engine/login.mjs";
import { buttonCandidates, controlCandidates, fieldCandidates, firstVisible, normalizeName, textCandidates, visibleCount } from "../../qa-engine/locators.mjs";
import { buildLocator } from "./locator-utils.mjs";
import { DEFAULT_ENVIRONMENT, resolveEnvironment, validateEnvironmentName } from "../../qa-engine/environment-config.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

const UNSAFE_LINK_TEXT = /log ?out|sign ?out|delete|remove|save|submit|cancel|purge|destroy|reset/i;
const UNSAFE_HREF = /log-?out|sign-?out|delete|remove|destroy|purge/i;
const MAX_ASSERTED_FIELDS = 2;
const MAX_ASSERTED_BUTTONS = 1;
// Extra loads per page; content that differs between loads (A/B variants, random data) is not asserted.
const STABILITY_RELOADS = 3;
// Script-driven links (no real href) are clicked to find their destination; bounded per page.
const MAX_CLICK_PROBES = 12;
const CLICKABLE_SELECTOR = 'a:not([href]), a[href="#"], a[href^="javascript:" i], [role=link]:not(a), [role=menuitem], [role=tab]';

function usage() {
  console.log(`Discover safe, reachable UI workflows and capture evidence

Usage:
  npm run discover -- [--env <name>] [--url <application-url>] [options]

Options:
  --env <name>            qa, staging, or production (default: qa)
  --url <url>             Override the selected environment's baseUrl
  --run-id <id>            Output folder name (default: workflow-discovery-<timestamp>)
  --max-pages <n>          Maximum same-origin pages to inspect (default: 20)
  --headed                 Show the browser during discovery
  --no-login               Do not submit a detected login form
  --probe-invalid-login    Also submit one invalid password to capture the rejection message
                           (off by default because repeated failures can lock accounts)

The URL defaults to the selected environment's baseUrl. Credentials are loaded
only from that environment's referenced environment variables.
`);
}

function valueAfter(args, option) {
  const index = args.indexOf(option);
  return index === -1 ? "" : args[index + 1];
}

function slug(value) {
  return String(value || "item")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "item";
}

function parseArgs(args) {
  if (args.includes("--help")) return null;
  const environmentIndex = args.indexOf("--env");
  const environmentArgument = environmentIndex === -1 ? DEFAULT_ENVIRONMENT : args[environmentIndex + 1];
  if (!environmentArgument) throw new Error("--env requires a value: qa, staging, or production.");
  const environmentName = validateEnvironmentName(environmentArgument);
  const environment = resolveEnvironment(environmentName);
  const rawUrl = valueAfter(args, "--url") || environment.baseUrl;
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error("The selected environment baseUrl or --url override must be a valid HTTP or HTTPS URL.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("The target URL must use http or https and must not contain embedded credentials.");
  }
  const maxPages = Number(valueAfter(args, "--max-pages") || 20);
  if (!Number.isInteger(maxPages) || maxPages < 1 || maxPages > 100) throw new Error("--max-pages must be an integer from 1 to 100.");
  const runId = valueAfter(args, "--run-id") || `workflow-discovery-${new Date().toISOString().replace(/[-:.TZ]/g, "").slice(0, 14)}`;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(runId)) throw new Error("--run-id contains invalid characters.");
  return {
    url: url.toString(),
    environmentName,
    runId,
    maxPages,
    headed: args.includes("--headed"),
    headless: args.includes("--headed") ? false : environment.browser?.headless ?? true,
    login: !args.includes("--no-login"),
    probeInvalidLogin: args.includes("--probe-invalid-login"),
  };
}

function cleanUrl(value) {
  const url = new URL(value);
  // Hash routes ("#/orders", "#!/orders") identify single-page-app screens; plain anchors do not.
  if (!/^#!?\//.test(url.hash)) url.hash = "";
  return url.toString();
}

/** Remove credential-looking values from captured page text before writing evidence. */
function sanitizeText(text) {
  return text
    .replace(/\b(password|passcode|passwd|pwd|pin)(\s*[:=]\s*)\S+/gi, "$1$2[redacted]")
    .replace(/\bbearer\s+\S+/gi, "Bearer [redacted]");
}

async function settle(page) {
  await page.waitForLoadState("domcontentloaded", { timeout: 30000 }).catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
}

async function visibleText(page) {
  return sanitizeText((await page.locator("body").innerText().catch(() => "")).replace(/\r/g, "")).slice(0, 20000);
}

/** Short visible leaf texts, used to detect messages that appear after an action. */
async function leafTexts(page) {
  return page.evaluate(() => {
    const out = new Set();
    for (const element of document.body.querySelectorAll("*")) {
      if (element.children.length) continue;
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      const text = (element.innerText || "").replace(/\s+/g, " ").trim();
      if (text.length >= 2 && text.length <= 80 && /[a-z]/i.test(text)) out.add(text);
    }
    return [...out];
  }).catch(() => []);
}

async function newTextsAfter(page, before, timeout = 6000) {
  const known = new Set(before);
  const deadline = Date.now() + timeout;
  let found = [];
  while (Date.now() < deadline && !found.length) {
    await page.waitForTimeout(300);
    found = (await leafTexts(page)).filter((text) => !known.has(text));
  }
  return found.filter((text) => !/password\s*[:=]/i.test(text));
}

/** Collect page content candidates: headings, labelled fields, buttons, and links. */
async function inventory(page) {
  return page.evaluate((clickableSelector) => {
    const norm = (value) => (value || "").replace(/\s+/g, " ").trim();
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    };
    const unique = (values) => [...new Set(values)];
    const headings = unique(
      [...document.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]")]
        .filter(visible)
        .map((element) => norm(element.innerText))
        .filter((text) => text.length >= 2 && text.length <= 80 && /[a-z]/i.test(text))
    );
    const skippedTypes = new Set(["hidden", "submit", "button", "reset", "checkbox", "radio", "file", "image"]);
    const fields = unique(
      [...document.querySelectorAll("input, textarea, select")]
        .filter(visible)
        .filter((element) => !skippedTypes.has((element.type || "").toLowerCase()))
        .map((element) => {
          let nearby = "";
          let node = element.parentElement;
          for (let depth = 0; depth < 4 && node && !nearby; depth += 1) {
            nearby = node.querySelector("label")?.innerText || "";
            node = node.parentElement;
          }
          return norm(element.getAttribute("aria-label") || element.labels?.[0]?.innerText || nearby || element.placeholder);
        })
        .filter((name) => name && name.length <= 60)
    );
    const buttons = unique(
      [...document.querySelectorAll("button, [role=button], input[type=submit], input[type=button]")]
        .filter(visible)
        .map((element) => norm(element.getAttribute("aria-label") || element.innerText || element.value))
        .filter((text) => text && text.length <= 40 && /[a-z]/i.test(text))
    );
    const links = [...document.querySelectorAll("a[href]")]
      .filter(visible)
      .map((anchor) => ({ text: norm(anchor.innerText || anchor.getAttribute("aria-label")), href: anchor.href }));
    const clickables = unique(
      [...document.querySelectorAll(clickableSelector)]
        .filter(visible)
        .map((element) => norm(element.innerText || element.getAttribute("aria-label")))
        .filter((text) => text && text.length <= 60 && /[a-z]/i.test(text))
    );
    return { headings, fields, buttons, links, clickables };
  }, CLICKABLE_SELECTOR);
}

/**
 * Keep only inventory entries present on every one of several loads of the page. Each extra load
 * uses a fresh browser context seeded with the post-login state, so per-session variation such as
 * cookie-bucketed A/B tests shows up the way it will across separate test runs.
 */
async function stableInventory(browser, baseState, viewport, inv, url) {
  const stable = { ...inv };
  for (let load = 0; load < STABILITY_RELOADS; load += 1) {
    const context = await browser.newContext({ viewport, storageState: baseState });
    try {
      const page = await context.newPage();
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
      await settle(page);
      // A load that lands elsewhere (session-bound or non-deep-linkable state) proves nothing.
      if (cleanUrl(page.url()) !== url) return { stable: inv, dropped: [] };
      const again = await inventory(page);
      for (const field of ["headings", "fields", "buttons"]) {
        const present = new Set(again[field]);
        stable[field] = stable[field].filter((name) => present.has(name));
      }
    } finally {
      await context.close();
    }
  }
  const dropped = ["headings", "fields", "buttons"].flatMap((field) => inv[field].filter((name) => !stable[field].includes(name)));
  return { stable, dropped };
}

/** Click script-driven links and return the same-origin destinations they navigate to. */
async function probeClickables(page, names, url, origin) {
  const found = [];
  for (const name of names.slice(0, MAX_CLICK_PROBES)) {
    const target = await firstVisible(controlCandidates(page, name));
    if (!target) continue;
    await target.click({ timeout: 5000 }).catch(() => {});
    await settle(page);
    const landed = cleanUrl(page.url());
    if (landed === url) continue;
    if (new URL(landed).origin === origin) found.push({ name, url: landed });
    await page.goto(url, { waitUntil: "domcontentloaded" }).catch(() => {});
    await settle(page);
    if (cleanUrl(page.url()) !== url) break; // the page cannot be revisited directly; stop probing it
  }
  return found;
}

/** Keep only candidates that the Gherkin step strategies can resolve on the live page. */
async function verifyCandidates(page, names, candidatesFor, limit) {
  const verified = [];
  for (const name of names) {
    if (verified.length >= limit) break;
    let matches = 0;
    for (const candidate of candidatesFor(page, name)) {
      matches = await visibleCount(candidate);
      if (matches) break;
    }
    if (matches) verified.push({ name, matches });
  }
  return verified;
}

function createDoc(options) {
  return {
    schemaVersion: "1.0.0",
    run: {
      id: options.runId,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      targetUrl: options.url,
      platform: "unknown",
      scope: "Safe same-origin reachable workflow inventory",
      limits: { maxStates: options.maxPages, maxActions: options.maxPages * 20, maxRecordsPerType: 3, waitTimeoutMs: 30000 },
      locale: "en-US",
      viewport: { width: 1440, height: 900 },
      status: "in_progress",
      readiness: "review_required",
      authentication: null,
      limitations: [
        "Only same-origin links visible from discovered states were traversed.",
        "Mutating controls, logout links, and destructive actions were excluded.",
        "Search, create, edit, and other data-changing journeys were not exercised and require approved test data.",
      ],
    },
    pages: [], states: [], elements: [], locators: [], actions: [], workflowGoals: [], approvals: [], requirements: [], scenarios: [], coverage: [], evidence: [], blockers: [],
    frontier: { unvisitedBranchIds: [], missingApprovals: [], missingRequirements: [], locatorGaps: [], validationGaps: [] },
  };
}

class DiscoveryRecorder {
  constructor(doc, runDir) {
    this.doc = doc;
    this.runDir = runDir;
    this.usedKeys = new Set();
    this.usedIds = new Set();
    this.evidenceCounter = 0;
  }

  uniqueId(base) {
    let id = base;
    for (let n = 2; this.usedIds.has(id); n += 1) id = `${base}-${n}`;
    this.usedIds.add(id);
    return id;
  }

  pageKey(route) {
    const base = slug(route === "/" ? "home" : route);
    let key = base;
    for (let n = 2; this.usedKeys.has(key); n += 1) key = `${base}-${n}`;
    this.usedKeys.add(key);
    return key;
  }

  async capture(page, key, label) {
    this.evidenceCounter += 1;
    const fileKey = `${String(this.evidenceCounter).padStart(2, "0")}-${key}`;
    await page.screenshot({ path: join(this.runDir, "screenshots", `${fileKey}.png`), fullPage: true, timeout: 15000 }).catch(() => {});
    writeFileSync(join(this.runDir, "snapshots", `${fileKey}.txt`), await visibleText(page), "utf8");
    const capturedAt = new Date().toISOString();
    const screenshot = { id: `ev-${fileKey}-screenshot`, type: "screenshot", relativePath: `screenshots/${fileKey}.png`, summary: `${label} screenshot.`, capturedAt, sanitized: true };
    const snapshot = { id: `ev-${fileKey}-snapshot`, type: "snapshot", relativePath: `snapshots/${fileKey}.txt`, summary: `${label} sanitized body-text snapshot.`, capturedAt, sanitized: true };
    this.doc.evidence.push(screenshot, snapshot);
    return [screenshot.id, snapshot.id];
  }

  addPage({ key, name, route, evidenceIds, text, authenticated }) {
    const role = process.env.QA_ROLE || "authorized test user";
    const pageId = `page-${key}`;
    const stateId = `state-${key}`;
    this.doc.pages.push({
      id: pageId,
      name,
      purpose: `Reachable page discovered through safe navigation. ${text.replace(/\s+/g, " ").slice(0, 240)}`,
      route,
      entryPath: "Safe same-origin link traversal",
      role,
      requirementIds: [`req-${key}`],
      scenarioIds: [],
      coverageId: `cov-${key}`,
      evidenceIds,
    });
    this.doc.states.push({
      id: stateId,
      pageId,
      name: `${name} loaded`,
      description: "The page was reached and observed without mutating application data.",
      identity: { route, tab: null, dialog: null, role: authenticated ? role : null, dataConditions: "Read-only inventory state" },
      evidenceIds,
    });
    this.doc.requirements.push({
      id: `req-${key}`,
      pageId,
      statement: `${name} is reachable${authenticated ? " for an authenticated user" : ""}.`,
      type: "observed_navigation",
      status: "confirmed",
      source: "Live same-origin traversal",
      provenance: "observed",
      evidenceIds,
    });
    return { pageId, stateId };
  }

  /** Record an element, its locator, and an action that uses it. Returns the action id. */
  addControl({ stateId, key, kind, name, recipe, verifiedMatches, action, constraints = null }) {
    const elementId = this.uniqueId(`el-${key}`);
    const locatorId = this.uniqueId(`loc-${key}`);
    const actionId = this.uniqueId(`act-${key}`);
    this.doc.elements.push({
      id: elementId, stateId, kind, accessibleName: name, label: name, controlType: kind,
      readOnly: kind !== "field", required: null, options: null, constraints,
    });
    const { expression } = buildLocator(recipe);
    const status = verifiedMatches ? "verified" : "unknown";
    this.doc.locators.push({
      id: locatorId, elementId, stateId, expression, recipe,
      uniqueness: verifiedMatches ? `${verifiedMatches} visible match(es); runtime uses the first visible match` : null,
      actionability: verifiedMatches ? "visible" : null,
      rechecks: [],
      status,
    });
    if (!verifiedMatches) this.doc.frontier.locatorGaps.push(`${name} on ${stateId} could not be resolved by name`);
    const now = new Date().toISOString();
    this.doc.actions.push({
      id: actionId, fromStateId: stateId, elementId, locatorId,
      input: null, approvalId: null, waitCondition: null, sideEffects: [], errors: [],
      startedAt: now, endedAt: now, evidenceIds: [],
      outcome: "success",
      ...action,
    });
    return actionId;
  }

  action(id) {
    return this.doc.actions.find((item) => item.id === id);
  }
}

function runValidation(discoveryPath) {
  const validator = join(projectRoot, "ui-workflow-discovery", "scripts", "validate-discovery.mjs");
  const result = spawnSync(process.execPath, [validator, discoveryPath, "--json-out"], { cwd: projectRoot, encoding: "utf8" });
  try {
    return JSON.parse(result.stdout);
  } catch {
    return { ranAt: new Date().toISOString(), passed: false, errors: [result.stderr || result.stdout || "Validation process failed."] };
  }
}

async function nameOf(locator) {
  return normalizeName(await locator.evaluate((element) =>
    element.getAttribute("aria-label") || element.labels?.[0]?.innerText || element.innerText || element.value || element.placeholder || ""
  ).catch(() => ""));
}

async function fieldNameOf(page, locator) {
  const candidates = await locator.evaluate((element) => {
    const out = [element.getAttribute("aria-label"), element.labels?.[0]?.innerText];
    let node = element.parentElement;
    for (let depth = 0; depth < 4 && node; depth += 1) {
      const label = node.querySelector("label");
      if (label) { out.push(label.innerText); break; }
      node = node.parentElement;
    }
    out.push(element.placeholder);
    return out;
  }).catch(() => []);
  for (const raw of candidates) {
    const name = normalizeName(raw);
    if (name && (await verifyCandidates(page, [name], fieldCandidates, 1)).length) return name;
  }
  return "";
}

/** Inspect a native login form, probe its safe validation, and log in. */
async function discoverLogin(page, recorder, options, credentials, entryInfo) {
  const doc = recorder.doc;
  const form = await findLoginForm(page);
  const usernameName = await fieldNameOf(page, form.username);
  const passwordName = await fieldNameOf(page, form.password);
  const submitName = await nameOf(form.submit);
  if (!usernameName || !passwordName || !submitName) {
    doc.blockers.push({ id: "blk-login-names", kind: "authentication", description: "The login form controls have no accessible names usable by business-readable steps.", stateId: entryInfo.stateId, evidenceIds: entryInfo.evidenceIds });
  }

  const login = { stateId: entryInfo.stateId, pageId: entryInfo.pageId, scenarios: [] };
  const fieldRecipe = (name) => ({ strategy: "label", text: name });
  login.fillUsername = recorder.addControl({
    stateId: login.stateId, key: "login-username", kind: "field", name: usernameName, recipe: fieldRecipe(usernameName), verifiedMatches: 1,
    constraints: "credential:username",
    action: { kind: "fill", risk: "read_only", input: "approved username", expected: "Approved username entered", actual: null },
  });
  login.fillPassword = recorder.addControl({
    stateId: login.stateId, key: "login-password", kind: "field", name: passwordName, recipe: fieldRecipe(passwordName), verifiedMatches: 1,
    constraints: "credential:secret",
    action: { kind: "fill", risk: "read_only", input: "approved test value", expected: "Approved secret entered (never recorded)", actual: null },
  });
  const submitRecipe = { strategy: "role", role: "button", name: submitName };
  login.submit = recorder.addControl({
    stateId: login.stateId, key: "login-submit", kind: "button", name: submitName, recipe: submitRecipe, verifiedMatches: 1,
    action: { kind: "submit", risk: "navigation", expected: "Authenticated landing page", actual: null },
  });

  const validationBefore = await leafTexts(page);
  await form.submit.click();
  const requiredMessages = await newTextsAfter(page, validationBefore, 3000);
  if (requiredMessages.length) {
    const evidenceIds = await recorder.capture(page, "login-empty-submit", "Login submitted without credentials");
    const submitEmpty = recorder.addControl({
      stateId: login.stateId, key: "login-submit-empty", kind: "button", name: submitName, recipe: submitRecipe, verifiedMatches: 1,
      action: { kind: "submit", risk: "read_only", expected: "Required-field validation", actual: requiredMessages.join("; "), evidenceIds },
    });
    const message = requiredMessages[0];
    const assertRequired = recorder.addControl({
      stateId: login.stateId, key: `login-message-${slug(message)}`, kind: "message", name: message, recipe: { strategy: "text", text: message, exact: true }, verifiedMatches: 1,
      action: { kind: "assert_text", risk: "read_only", expected: message, actual: message, evidenceIds },
    });
    login.scenarios.push({ key: "login-required", type: "validation", title: "Login requires credentials", actions: [submitEmpty, assertRequired], evidenceIds, expected: `The application displays "${message}"` });
    login.requiredMessage = message;
  }

  if (options.probeInvalidLogin) {
    await page.goto(options.url, { waitUntil: "domcontentloaded" });
    await settle(page);
    const probeForm = await findLoginForm(page);
    if (probeForm) {
      await probeForm.username.fill(credentials.username);
      await probeForm.password.fill(`invalid-${Date.now()}`);
      const before = await leafTexts(page);
      await probeForm.submit.click();
      const errorMessages = await newTextsAfter(page, before);
      if (errorMessages.length) {
        const evidenceIds = await recorder.capture(page, "login-invalid", "Login rejected with an invalid secret");
        const fillInvalid = recorder.addControl({
          stateId: login.stateId, key: "login-password-invalid", kind: "field", name: passwordName, recipe: fieldRecipe(passwordName), verifiedMatches: 1,
          constraints: "credential:secret",
          action: { kind: "fill", risk: "read_only", input: "invalid test value", expected: "Invalid secret entered", actual: null },
        });
        const message = errorMessages[0];
        const assertError = recorder.addControl({
          stateId: login.stateId, key: `login-message-${slug(message)}`, kind: "message", name: message, recipe: { strategy: "text", text: message, exact: true }, verifiedMatches: 1,
          action: { kind: "assert_text", risk: "read_only", expected: message, actual: message, evidenceIds },
        });
        login.scenarios.push({ key: "login-invalid", type: "negative", title: "Login rejects an invalid password", actions: [login.fillUsername, fillInvalid, login.submit, assertError], evidenceIds, expected: `The application displays "${message}"` });
        login.invalidMessage = message;
      }
    }
  }

  await page.goto(options.url, { waitUntil: "domcontentloaded" });
  await settle(page);
  const loginUrl = cleanUrl(page.url());
  await submitNativeLogin(page, credentials);
  await page.waitForURL((url) => cleanUrl(url.toString()) !== loginUrl, { timeout: 10000 }).catch(() => {});
  await settle(page);
  doc.run.authentication = { method: "native credentials from environment", landmark: "Login form no longer visible after submit", evidenceIds: entryInfo.evidenceIds };
  return login;
}

async function discover(options) {
  const credentials = options.login
    ? resolveCredentials(options.environmentName)
    : { username: "", password: "", usernameEnv: "", passwordEnv: "" };
  const runDir = join(projectRoot, "workflow-discovery-runs", options.runId);
  if (existsSync(runDir)) throw new Error(`Run directory already exists: ${runDir}`);
  mkdirSync(join(runDir, "screenshots"), { recursive: true });
  mkdirSync(join(runDir, "snapshots"), { recursive: true });

  const doc = createDoc(options);
  const recorder = new DiscoveryRecorder(doc, runDir);
  const origin = new URL(options.url).origin;

  const browser = await chromium.launch({ headless: options.headless });
  const context = await browser.newContext({ viewport: doc.run.viewport });
  const page = await context.newPage();
  page.setDefaultNavigationTimeout(30000);
  page.setDefaultTimeout(15000);

  const pageInfos = [];
  const stateByUrl = new Map();
  const seenHrefs = new Set();
  let login = null;

  try {
    await page.goto(options.url, { waitUntil: "domcontentloaded" });
    await settle(page);
    doc.run.platform = /__next|data-reactroot|_reactListening|oxd-/i.test(await page.content()) ? "react" : /appian/i.test(await page.content()) ? "appian" : "unknown";

    const queue = [];
    if (await findLoginForm(page)) {
      const route = new URL(page.url()).pathname;
      const key = recorder.pageKey(route);
      const heading = (await inventory(page)).headings[0] || "Login";
      const evidenceIds = await recorder.capture(page, key, heading);
      const entryInfo = { ...recorder.addPage({ key, name: heading, route, evidenceIds, text: await visibleText(page), authenticated: false }), evidenceIds, key };
      stateByUrl.set(cleanUrl(page.url()), entryInfo.stateId);
      if (!options.login) {
        doc.run.authentication = { method: "not attempted (--no-login)", landmark: "Login form visible", evidenceIds };
        doc.blockers.push({ id: "blk-login-skipped", kind: "authentication", description: "A login form was found but --no-login was set.", stateId: entryInfo.stateId, evidenceIds });
      } else if (!credentials.username || !credentials.password) {
        doc.run.authentication = { method: "not attempted", landmark: "Login form visible", evidenceIds };
        doc.blockers.push({ id: "blk-login-credentials", kind: "authentication", description: `A login form was found but ${credentials.usernameEnv}/${credentials.passwordEnv} are not set.`, stateId: entryInfo.stateId, evidenceIds });
      } else {
        login = await discoverLogin(page, recorder, options, credentials, entryInfo);
        login.key = key;
        login.name = heading;
        login.evidenceIds = evidenceIds;
        queue.push({ current: true, viaActionId: login.submit, depth: 1 });
      }
    } else {
      doc.run.authentication = { method: "not required", landmark: "Entry page loaded without a login form", evidenceIds: [] };
      queue.push({ current: true, viaActionId: null, depth: 0 });
    }

    const authenticated = Boolean(login);
    // Only a login is worth carrying into stability samples; anything else (for example A/B bucket
    // cookies set by the entry page) would hide per-session variation.
    let baseState = login ? await context.storageState() : undefined;
    let reauthentications = 0;
    while (queue.length && doc.pages.length < options.maxPages) {
      const item = queue.shift();
      if (!item.current && stateByUrl.has(item.url)) {
        if (item.viaActionId) recorder.action(item.viaActionId).toStateId = stateByUrl.get(item.url);
        continue;
      }
      try {
        if (!item.current) await page.goto(item.url, { waitUntil: "domcontentloaded" });
        await settle(page);
        item.url ??= cleanUrl(page.url());
      } catch (error) {
        // Slow or overloaded servers often succeed on a second attempt; retry once at the back of the queue.
        if (!item.retried) {
          queue.push({ ...item, retried: true });
          continue;
        }
        doc.blockers.push({ id: recorder.uniqueId("blk-navigation"), kind: "navigation", description: `Could not inspect ${item.url}: ${error.message.split("\n")[0]}` });
        continue;
      }
      const currentUrl = cleanUrl(page.url());
      // Redirected back to the original login page: the session ended (timeout, server reset).
      // Log in again and retry. A credential prompt on the requested page itself is a deliberate
      // re-authentication gate and is handled below as a blocker, never filled in automatically.
      if (login && !item.current && stateByUrl.get(currentUrl) === login.stateId && item.url !== currentUrl) {
        if (reauthentications < 3 && !item.reauthenticated) {
          reauthentications += 1;
          try {
            await submitNativeLogin(page, credentials);
            await settle(page);
            baseState = await context.storageState();
            queue.unshift({ ...item, reauthenticated: true });
          } catch (error) {
            doc.blockers.push({ id: recorder.uniqueId("blk-reauthentication"), kind: "authentication", description: `Session ended and re-login failed: ${error.message.split("\n")[0]}` });
          }
        } else {
          doc.blockers.push({ id: recorder.uniqueId("blk-session-ended"), kind: "authentication", description: `${item.url} redirected to the login page (session ended); not traversed.` });
        }
        continue;
      }
      if (stateByUrl.has(currentUrl)) {
        stateByUrl.set(item.url, stateByUrl.get(currentUrl));
        if (item.viaActionId) recorder.action(item.viaActionId).toStateId = stateByUrl.get(currentUrl);
        continue;
      }
      if (authenticated && await findLoginForm(page)) {
        doc.blockers.push({ id: recorder.uniqueId("blk-reauthentication"), kind: "authentication", description: `${item.url} shows a credential form (session ended or re-authentication gate); not traversed.` });
        continue;
      }

      const { stable: inv, dropped } = await stableInventory(browser, baseState, doc.run.viewport, await inventory(page), currentUrl);
      if (dropped.length) doc.frontier.missingRequirements.push(`${currentUrl}: content changed between loads and is not asserted: ${dropped.slice(0, 5).join("; ")}`);
      const route = new URL(currentUrl).pathname + (new URL(currentUrl).hash || "");
      const key = recorder.pageKey(route);
      const via = item.viaActionId ? recorder.action(item.viaActionId) : null;
      const viaName = via?.kind === "click" ? doc.elements.find((element) => element.id === via.elementId)?.label : "";
      const name = viaName || inv.headings[0] || route.split("/").filter(Boolean).pop() || "Application entry";
      const evidenceIds = await recorder.capture(page, key, name);
      const info = { ...recorder.addPage({ key, name, route, evidenceIds, text: await visibleText(page), authenticated }), key, name, route, evidenceIds, viaActionId: item.viaActionId, depth: item.depth };
      stateByUrl.set(currentUrl, info.stateId);
      stateByUrl.set(item.url, info.stateId);
      if (via) via.toStateId = info.stateId;

      info.texts = await leafTexts(page);
      info.linkTexts = inv.links.map((link) => link.text).filter(Boolean);
      info.headings = await verifyCandidates(page, inv.headings, textCandidates, 6);
      info.fields = await verifyCandidates(page, inv.fields, fieldCandidates, 8);
      info.buttons = await verifyCandidates(page, inv.buttons.filter((text) => !UNSAFE_LINK_TEXT.test(text)), buttonCandidates, 8);
      pageInfos.push(info);

      for (const link of inv.links) {
        let target;
        try {
          target = new URL(link.href);
        } catch {
          continue;
        }
        if (target.origin !== origin || !link.text || UNSAFE_LINK_TEXT.test(link.text) || UNSAFE_HREF.test(target.pathname)) continue;
        const href = cleanUrl(target.toString());
        if (seenHrefs.has(href) || stateByUrl.has(href)) continue;
        seenHrefs.add(href);
        const matches = (await verifyCandidates(page, [link.text], controlCandidates, 1))[0]?.matches || 0;
        const actionId = recorder.addControl({
          stateId: info.stateId, key: `${key}-${slug(link.text)}`, kind: "link", name: link.text,
          recipe: { strategy: "role", role: "link", name: link.text }, verifiedMatches: matches,
          action: { kind: "click", risk: "navigation", waitCondition: "destination DOM loaded", expected: `Navigation to ${target.pathname}`, actual: `Same-origin link: ${href}`, evidenceIds },
        });
        queue.push({ url: href, viaActionId: actionId, depth: item.depth + 1 });
      }

      const probeNames = inv.clickables.filter((text) => !UNSAFE_LINK_TEXT.test(text));
      for (const { name: linkName, url: href } of await probeClickables(page, probeNames, currentUrl, origin)) {
        if (seenHrefs.has(href) || stateByUrl.has(href) || UNSAFE_HREF.test(new URL(href).pathname)) continue;
        seenHrefs.add(href);
        const actionId = recorder.addControl({
          stateId: info.stateId, key: `${key}-${slug(linkName)}`, kind: "link", name: linkName,
          recipe: { strategy: "text", text: linkName, exact: true }, verifiedMatches: 1,
          action: { kind: "click", risk: "navigation", waitCondition: "destination DOM loaded", expected: `Navigation to ${new URL(href).pathname}`, actual: `Script-driven navigation: ${href}`, evidenceIds },
        });
        queue.push({ url: href, viaActionId: actionId, depth: item.depth + 1 });
      }
    }

    for (const action of doc.actions) {
      if (action.kind === "click" && !action.toStateId) {
        doc.frontier.unvisitedBranchIds.push(`branch-${action.id.slice(4)}`.slice(0, 120));
      }
    }

    buildScenarios(doc, recorder, pageInfos, login, authenticated);

    doc.run.status = doc.pages.length > 1 ? "complete" : "partial";
    doc.run.readiness = "review_required";
    doc.run.finishedAt = new Date().toISOString();
    doc.frontier.validationGaps.push("Search, create, edit, and delete journeys require approved test data and explicit approval.");
    if (login && !login.invalidMessage) doc.frontier.validationGaps.push("Invalid-credential rejection was not probed (use --probe-invalid-login on an approved account).");

    const discoveryPath = join(runDir, "discovery.json");
    writeFileSync(discoveryPath, JSON.stringify(doc, null, 2) + "\n", "utf8");
    doc.validation = runValidation(discoveryPath);
    writeFileSync(discoveryPath, JSON.stringify(doc, null, 2) + "\n", "utf8");
    const renderer = join(projectRoot, "ui-workflow-discovery", "scripts", "render-report.mjs");
    const report = spawnSync(process.execPath, [renderer, discoveryPath, "--overwrite"], { cwd: projectRoot, encoding: "utf8" });
    if (report.status !== 0) throw new Error(report.stderr || "Report rendering failed.");
    console.log(`Discovery complete: ${discoveryPath}`);
    console.log(`Pages: ${doc.pages.length}; workflows: ${doc.workflowGoals.length}; scenarios: ${doc.scenarios.length}; actions: ${doc.actions.length}; blockers: ${doc.blockers.length}; unvisited links: ${doc.frontier.unvisitedBranchIds.length}`);
    if (!doc.validation.passed) throw new Error(`Discovery validation failed: ${doc.validation.errors.join("; ")}`);
  } finally {
    await context.close();
    await browser.close();
  }
}

/**
 * Items present on at least half of the page templates are shared chrome, not page content.
 * Pages are grouped by route (query strings ignored), so many records of one template, such as
 * product detail pages, count once instead of turning that template's content into chrome.
 */
function sharedChrome(pageInfos, field) {
  const byTemplate = new Map();
  for (const info of pageInfos) {
    const names = byTemplate.get(info.route) || new Set();
    for (const item of info[field]) names.add(typeof item === "string" ? item : item.name);
    byTemplate.set(info.route, names);
  }
  if (byTemplate.size < 3) return new Set();
  const counts = new Map();
  for (const names of byTemplate.values()) {
    for (const name of names) counts.set(name, (counts.get(name) || 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count >= Math.ceil(byTemplate.size / 2)).map(([name]) => name));
}

/** Click actions leading from the landing page to this page, following each page's inbound link. */
function pathTo(info, recorder, loginSubmitId) {
  const path = [];
  const seen = new Set();
  let actionId = info.viaActionId;
  while (actionId && actionId !== loginSubmitId && !seen.has(actionId)) {
    seen.add(actionId);
    path.unshift(actionId);
    actionId = recorder.pageInfoByState.get(recorder.action(actionId).fromStateId)?.viaActionId;
  }
  return path;
}

function addCoverage(doc, info, { validation = null, negative = null } = {}) {
  doc.coverage.push({
    id: `cov-${info.key}`,
    pageId: info.pageId,
    positive: { applicability: "applicable", observedCases: [`${info.name} loads and shows its content`], proposedCases: [], gaps: [], reason: null },
    negative: negative
      ? { applicability: "applicable", observedCases: [negative], proposedCases: [], gaps: [], reason: null }
      : { applicability: "unknown", observedCases: [], proposedCases: [`Unauthorized access to ${info.name}`], gaps: ["Requires an approved negative test"], reason: "Read-only discovery does not alter permissions" },
    boundary: { applicability: "unknown", observedCases: [], proposedCases: [], gaps: [], reason: "No boundary data was entered" },
    validation: validation
      ? { applicability: "applicable", observedCases: [validation], proposedCases: [], gaps: [], reason: null }
      : { applicability: "unknown", observedCases: [], proposedCases: [], gaps: [`Validate controls on ${info.name}`], reason: "Discovery does not submit forms" },
  });
}

function pushScenario(doc, { id, goalId, type, title, preconditions, actionIds, pageIds, expected, recorder }) {
  doc.scenarios.push({
    id,
    title,
    type,
    workflowGoalId: goalId,
    description: "Generated from observed, read-only discovery.",
    preconditions,
    steps: actionIds.map((actionId, index) => {
      const action = recorder.action(actionId);
      return {
        order: index + 1,
        description: action.expected || action.kind,
        actionId,
        fromStateId: action.fromStateId,
        ...(action.toStateId ? { toStateId: action.toStateId } : {}),
        locatorId: action.locatorId,
        waitCondition: action.waitCondition ?? null,
        assertionTargetIds: action.kind.startsWith("assert") ? [action.elementId] : [],
      };
    }),
    testData: {},
    expectedResult: expected,
    postconditions: [],
    priority: type === "positive" ? "high" : "medium",
    priorityRationale: type === "positive" ? "Primary reachable journey" : "Observed validation behaviour",
    severity: "medium",
    severityRationale: "Read-only observation",
    reviewStatus: "review_required",
    pageIds,
  });
  for (const page of doc.pages) {
    if (pageIds.includes(page.id)) page.scenarioIds.push(id);
  }
}

function buildScenarios(doc, recorder, pageInfos, login, authenticated) {
  recorder.pageInfoByState = new Map(pageInfos.map((info) => [info.stateId, info]));
  // Non-link text repeated on most pages (for example the signed-in user's name) is chrome, not
  // page content. Navigation labels are kept: a heading matching a menu item still identifies a page.
  const linkTexts = new Set(pageInfos.flatMap((info) => info.linkTexts));
  const chromeTexts = [...sharedChrome(pageInfos, "texts")].filter((text) => !linkTexts.has(text));
  const chrome = {
    headings: new Set([...sharedChrome(pageInfos, "headings"), ...chromeTexts]),
    fields: sharedChrome(pageInfos, "fields"),
    buttons: sharedChrome(pageInfos, "buttons"),
  };
  const preconditions = authenticated ? ["User authenticated"] : ["Application entry page loaded"];
  const usedGoalNames = new Set();
  const headingPages = new Map();
  for (const info of pageInfos) {
    for (const { name } of info.headings) headingPages.set(name, (headingPages.get(name) || 0) + 1);
  }

  for (const info of pageInfos) {
    const headings = info.headings.filter(({ name }) => !chrome.headings.has(name));
    const fields = info.fields.filter(({ name }) => !chrome.fields.has(name)).slice(0, MAX_ASSERTED_FIELDS);
    const buttons = info.buttons.filter(({ name }) => !chrome.buttons.has(name)).slice(0, MAX_ASSERTED_BUTTONS);
    // Headings unique to one page identify it best; headings shared by a section (for example a
    // record owner's name across tabs) are often data rather than structure.
    const unique = headings.filter(({ name }) => headingPages.get(name) === 1);
    const heading = unique.find(({ name }) => name !== info.name) || unique[0] ||
      headings.find(({ name }) => name !== info.name) || headings[0];
    info.assertHeading = heading?.name || "";

    const assertions = [];
    if (heading) {
      assertions.push(recorder.addControl({
        stateId: info.stateId, key: `${info.key}-heading-${slug(heading.name)}`, kind: "heading", name: heading.name,
        recipe: { strategy: "text", text: heading.name, exact: true }, verifiedMatches: heading.matches,
        action: { kind: "assert_text", risk: "read_only", expected: heading.name, actual: heading.name, evidenceIds: info.evidenceIds },
      }));
    }
    for (const field of fields) {
      assertions.push(recorder.addControl({
        stateId: info.stateId, key: `${info.key}-field-${slug(field.name)}`, kind: "field", name: field.name,
        recipe: { strategy: "label", text: field.name }, verifiedMatches: field.matches,
        action: { kind: "assert_visible", risk: "read_only", expected: `${field.name} field visible`, actual: `${field.name} field visible`, evidenceIds: info.evidenceIds },
      }));
    }
    for (const button of buttons) {
      assertions.push(recorder.addControl({
        stateId: info.stateId, key: `${info.key}-button-${slug(button.name)}`, kind: "button", name: button.name,
        recipe: { strategy: "role", role: "button", name: button.name }, verifiedMatches: button.matches,
        action: { kind: "assert_visible", risk: "read_only", expected: `${button.name} button visible`, actual: `${button.name} button visible`, evidenceIds: info.evidenceIds },
      }));
    }

    const path = pathTo(info, recorder, login?.submit);
    const isLanding = !path.length;
    let goalName = isLanding ? `View ${info.name}${authenticated ? " after login" : ""}` : `Open ${info.name}`;
    if (usedGoalNames.has(goalName) && info.assertHeading) goalName = `${goalName} - ${info.assertHeading}`;
    for (let n = 2; usedGoalNames.has(goalName); n += 1) goalName = `${goalName} ${n}`;
    usedGoalNames.add(goalName);

    const goalId = `wg-${info.key}`;
    const actionIds = [...path, ...assertions];
    doc.workflowGoals.push({
      id: goalId,
      goal: goalName,
      entryStateId: info.stateId,
      preconditions,
      role: process.env.QA_ROLE || "authorized test user",
      requiredData: [],
      completionCriteria: info.assertHeading ? `"${info.assertHeading}" is displayed` : `${info.name} loads`,
      observedPath: actionIds,
      candidateBranchIds: [],
      status: assertions.length ? "observed" : "partial",
    });
    if (actionIds.length) {
      const shown = info.assertHeading ? ` and sees "${info.assertHeading}"` : "";
      pushScenario(doc, {
        id: `scn-${info.key}-open`, goalId, type: "positive",
        title: isLanding ? `User lands on ${info.name}${shown}` : `User opens ${info.name}${shown}`,
        preconditions, actionIds, pageIds: [info.pageId], expected: info.assertHeading ? `"${info.assertHeading}" is displayed` : `${info.name} loads`, recorder,
      });
    } else {
      doc.frontier.missingRequirements.push(`${info.name}: no page-specific content could be verified for assertions`);
    }
    addCoverage(doc, info);
  }

  if (login) {
    const landing = pageInfos.find((info) => info.viaActionId === login.submit);
    const loginInfo = { key: login.key, pageId: login.pageId, stateId: login.stateId, name: login.name };
    const goalId = `wg-${login.key}`;
    const positive = [login.fillUsername, login.fillPassword, login.submit];
    if (landing?.assertHeading) {
      positive.push(recorder.addControl({
        stateId: landing.stateId, key: `${login.key}-landing-${slug(landing.assertHeading)}`, kind: "heading", name: landing.assertHeading,
        recipe: { strategy: "text", text: landing.assertHeading, exact: true }, verifiedMatches: 1,
        action: { kind: "assert_text", risk: "read_only", expected: landing.assertHeading, actual: landing.assertHeading, evidenceIds: landing.evidenceIds },
      }));
    }
    if (landing) {
      recorder.action(login.submit).toStateId = landing.stateId;
      positive.push(recorder.addControl({
        stateId: landing.stateId, key: `${login.key}-landing-address`, kind: "address", name: landing.route,
        recipe: { strategy: "text", text: landing.route }, verifiedMatches: 1,
        action: { kind: "assert_url", risk: "read_only", expected: landing.route, actual: landing.route, evidenceIds: landing.evidenceIds },
      }));
    }
    const entryPreconditions = ["Application entry page loaded"];
    const allActions = new Set(positive);
    pushScenario(doc, {
      id: `scn-${login.key}-valid`, goalId, type: "positive", title: "User logs in with approved credentials",
      preconditions: entryPreconditions, actionIds: positive, pageIds: [login.pageId, ...(landing ? [landing.pageId] : [])],
      expected: landing?.assertHeading ? `"${landing.assertHeading}" is displayed` : "The login form is no longer visible", recorder,
    });
    for (const scenario of login.scenarios) {
      scenario.actions.forEach((id) => allActions.add(id));
      pushScenario(doc, {
        id: `scn-${scenario.key}`, goalId, type: scenario.type, title: scenario.title,
        preconditions: entryPreconditions, actionIds: scenario.actions, pageIds: [login.pageId], expected: scenario.expected, recorder,
      });
    }
    doc.workflowGoals.unshift({
      id: goalId,
      goal: `Log in to the application`,
      entryStateId: login.stateId,
      preconditions: entryPreconditions,
      role: process.env.QA_ROLE || "authorized test user",
      requiredData: ["Approved test credentials"],
      completionCriteria: "The login form disappears and the landing page is shown",
      observedPath: [...allActions],
      candidateBranchIds: [],
      status: "observed",
    });
    if (login.requiredMessage) {
      doc.requirements.push({ id: `req-${login.key}-required`, pageId: login.pageId, statement: `Submitting the login form without credentials shows "${login.requiredMessage}".`, type: "validation", status: "confirmed", source: "Live empty-submit probe", provenance: "observed", evidenceIds: login.evidenceIds });
    }
    addCoverage(doc, loginInfo, {
      validation: login.requiredMessage ? `Empty submit shows "${login.requiredMessage}"` : null,
      negative: login.invalidMessage ? `Invalid password shows "${login.invalidMessage}"` : null,
    });
  }
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (!options) usage();
  else {
    console.log(`Environment: ${options.environmentName}`);
    await discover(options);
  }
} catch (error) {
  console.error(`Discovery error: ${error.message}`);
  process.exitCode = 1;
}
