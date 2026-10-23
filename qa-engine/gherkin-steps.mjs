import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "@playwright/test";
import { After, Before, Given, Then, When, setDefaultTimeout } from "@cucumber/cucumber";
import { screenshotName } from "./execution-report.mjs";
import { passwordFieldVisible, resolveCredentials, submitNativeLogin, waitForLoginForm } from "./login.mjs";
import { redactedScreenshot, SelfHealingLocatorService, recordSelfHealingOutcome } from "./self-healing.mjs";
import {
  buttonCandidates,
  controlCandidates,
  fieldCandidates,
  firstVisible,
  textCandidates,
  waitForFirstVisible as waitForVisibleWithin,
} from "./locators.mjs";

setDefaultTimeout(120000);

const WAIT_TIMEOUT = Number(process.env.QA_WAIT_TIMEOUT_MS || 20000);
const SELF_HEALING_MODE = process.env.QA_SELF_HEALING_MODE || (process.env.QA_SELF_HEAL === "true" ? "safe-auto" : "off");
const SELF_HEALING_THRESHOLD = Number(process.env.QA_SELF_HEALING_MIN_CONFIDENCE || 0.72);
const RUN_DIR = process.env.QA_RUN_DIR || "qa-runs";
const SELF_HEALING_REDACT_SELECTORS = process.env.QA_SELF_HEALING_REDACT_SELECTORS
  ? JSON.parse(process.env.QA_SELF_HEALING_REDACT_SELECTORS)
  : [];

function pageFor(world) {
  if (!world.page) throw new Error("The Playwright page is not available.");
  return world.page;
}

async function resolveActionLocator(world, {
  page,
  primary,
  primaryType,
  primaryExpression,
  candidates,
  name,
  role,
  kind,
  step,
  actionType,
  approvedAlternatives = [],
}) {
  if (SELF_HEALING_MODE === "off") {
    const found = await waitForVisibleWithin(() => candidates, `target "${name}"`, WAIT_TIMEOUT);
    return found;
  }
  const service = world.selfHealingService;
  const result = await service.resolve({
    page,
    primary,
    primaryType,
    primaryExpression,
    expected: { name, role },
    kind,
    step,
    scenario: world.scenarioName,
    actionType,
    approvedAlternatives,
    recentApiFailure: () => world.lastApiFailureAt && Date.now() - world.lastApiFailureAt < 5000,
    onDecision: (decision) => world.healingDecisions.push(decision),
    timeout: WAIT_TIMEOUT,
  });
  return result.locator;
}

function resolveFieldForAction(world, fieldName, step, actionType) {
  const page = pageFor(world);
  const candidates = fieldCandidates(page, fieldName);
  return resolveActionLocator(world, {
    page,
    primary: page.getByLabel(fieldName, { exact: true }),
    primaryType: "label",
    primaryExpression: `getByLabel(${JSON.stringify(fieldName)}, { exact: true })`,
    candidates,
    approvedAlternatives: candidates.slice(4).map((locator) => ({
      locator,
      strategy: "approved-label-association",
      expression: "associated label locator",
    })),
    name: fieldName,
    role: ["textbox", "combobox"],
    kind: "field",
    step,
    actionType,
  });
}

async function loadSelfHealingProvider() {
  const providerPath = process.env.QA_SELF_HEALING_PROVIDER;
  if (!providerPath) return undefined;
  const providerModule = await import(pathToFileURL(resolve(providerPath)).href);
  const discoverLocator = providerModule.discoverLocator || providerModule.default?.discoverLocator;
  if (typeof discoverLocator !== "function") {
    throw new Error("The self-healing provider must export an async discoverLocator function.");
  }
  return discoverLocator;
}

// Every lookup below polls for visibility, so a short network-idle grace period is enough;
// many single-page applications never become fully idle.
async function settle(page) {
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 1500 }).catch(() => {});
}

async function findField(world, name) {
  const page = pageFor(world);
  return waitForVisibleWithin(() => fieldCandidates(page, name), `field "${name}"`, WAIT_TIMEOUT);
}

async function assertVisibleText(page, text) {
  await waitForVisibleWithin(() => textCandidates(page, text), `text "${text}"`, WAIT_TIMEOUT);
}

// The runner creates a per-run directory; direct cucumber-js invocations fall back to qa-runs/.
Before(async function (scenario) {
  this.scenarioName = scenario.pickle.name;
  this.healingDecisions = [];
  const credentials = resolveCredentials();
  this.sensitiveValues = [credentials.username, credentials.password].filter(Boolean);
  this.selfHealingService = new SelfHealingLocatorService({
    mode: SELF_HEALING_MODE,
    minConfidence: SELF_HEALING_THRESHOLD,
    runDir: RUN_DIR,
    mcpProvider: await loadSelfHealingProvider(),
    sensitiveValues: this.sensitiveValues,
    redactSelectors: SELF_HEALING_REDACT_SELECTORS,
  });
  mkdirSync(RUN_DIR, { recursive: true });
  if (!process.env.QA_BASE_URL) throw new Error("QA_BASE_URL is not set. Use npm run gherkin -- --url <url>.");
  const headed = process.env.QA_HEADED === "true";
  this.browser = await chromium.launch({ headless: !headed });
  const contextOptions = process.env.QA_STORAGE_STATE
    ? { storageState: process.env.QA_STORAGE_STATE }
    : {};
  this.context = await this.browser.newContext(contextOptions);
  this.page = await this.context.newPage();
  this.page.on("requestfailed", (request) => {
    if (["xhr", "fetch"].includes(request.resourceType())) this.lastApiFailureAt = Date.now();
  });
  this.page.on("response", (response) => {
    if (response.status() >= 400 && ["xhr", "fetch"].includes(response.request().resourceType())) {
      this.lastApiFailureAt = Date.now();
    }
  });
  this.baseUrl = process.env.QA_BASE_URL;
  await this.page.goto(this.baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
});

After(async function (scenario) {
  const outcome = scenario.result?.status === "PASSED" ? "scenario-passed" : "scenario-failed";
  for (const decision of this.healingDecisions || []) {
    recordSelfHealingOutcome(RUN_DIR, decision, outcome);
  }
  if (scenario.result?.status === "FAILED" && this.page) {
    const file = screenshotName(scenario.gherkinDocument?.feature?.name, scenario.pickle.name);
    try {
      await redactedScreenshot(this.page, join(RUN_DIR, file), this.sensitiveValues, SELF_HEALING_REDACT_SELECTORS);
    } catch (error) {
      console.error(`Unable to capture redacted failure screenshot: ${error.message}`);
    }
  }
  await this.context?.close();
  await this.browser?.close();
});

Given("the user is authenticated", async function () {
  const page = pageFor(this);
  await page.goto(this.baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await settle(page);

  // Client-rendered login forms can appear after the load events. Without a saved session a form
  // is expected, so wait longer; with one, only briefly confirm that no form appeared.
  const form = await waitForLoginForm(page, process.env.QA_STORAGE_STATE ? 3000 : WAIT_TIMEOUT);
  if (form) {
    await submitNativeLogin(page, resolveCredentials());
  }
  if (await passwordFieldVisible(page)) {
    throw new Error("Authentication did not complete: a password field is still visible.");
  }
});

Given("the user is on the application entry page", async function () {
  const page = pageFor(this);
  await page.goto(this.baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
  await settle(page);
});

Given("the user is on the {string} page", async function (pageName) {
  const page = pageFor(this);
  const target = /^https?:\/\//i.test(pageName)
    ? pageName
    : new URL(pageName.startsWith("/") ? pageName : `/${pageName}`, this.baseUrl).toString();
  await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60000 });
  await settle(page);
});

When("the user selects {string}", async function (controlName) {
  const page = pageFor(this);
  const control = await resolveActionLocator(this, {
    page,
    primary: page.getByRole("button", { name: controlName, exact: true }),
    primaryType: "role",
    primaryExpression: `getByRole("button", { name: ${JSON.stringify(controlName)}, exact: true })`,
    candidates: controlCandidates(page, controlName),
    name: controlName,
    role: ["button", "link", "tab", "menuitem", "option"],
    kind: "control",
    step: `select control "${controlName}"`,
    actionType: "click",
  });
  await control.click();
  await settle(page);
});

When("the user selects {string} from {string}", async function (option, fieldName) {
  const page = pageFor(this);
  const field = await resolveFieldForAction(this, fieldName, `select option from field "${fieldName}"`, "click");
  const tagName = await field.evaluate((element) => element.tagName.toLowerCase());
  if (tagName === "select") {
    await field.selectOption({ label: option });
  } else {
    await field.click();
    const choice = await resolveActionLocator(this, {
      page,
      primary: page.getByRole("option", { name: option, exact: true }),
      primaryType: "role",
      primaryExpression: `getByRole("option", { name: ${JSON.stringify(option)}, exact: true })`,
      candidates: [page.getByRole("option", { name: option, exact: true }), page.getByText(option, { exact: true })],
      name: option,
      role: "option",
      kind: "control",
      step: `select option "${option}"`,
      actionType: "click",
    });
    await choice.click();
  }
  await settle(page);
});

When("the user enters {string} in the {string} field", async function (value, fieldName) {
  const field = await resolveFieldForAction(this, fieldName, `enter value in field "${fieldName}"`, "fill");
  await field.fill(value);
});

When("the user enters the approved username in the {string} field", async function (fieldName) {
  const { username, usernameEnv } = resolveCredentials();
  if (!username) throw new Error(`Set ${usernameEnv} or authentication.username in qa.config.local.json.`);
  const field = await resolveFieldForAction(this, fieldName, `enter approved username in field "${fieldName}"`, "fill");
  await field.fill(username);
});

When("the user enters the approved test value in the {string} field", async function (fieldName) {
  const { password, passwordEnv } = resolveCredentials();
  if (!password) throw new Error(`Set ${passwordEnv} in .env.local or the environment.`);
  const field = await resolveFieldForAction(this, fieldName, `enter approved credential in field "${fieldName}"`, "fill");
  await field.fill(password);
});

When("the user enters an invalid test value in the {string} field", async function (fieldName) {
  const field = await resolveFieldForAction(this, fieldName, `enter invalid test value in field "${fieldName}"`, "fill");
  await field.fill(`invalid-${Date.now()}`);
});

When("the user clears the {string} field", async function (fieldName) {
  const field = await resolveFieldForAction(this, fieldName, `clear field "${fieldName}"`, "fill");
  await field.fill("");
});

When("the user submits the {string}", async function (buttonName) {
  const page = pageFor(this);
  const button = await resolveActionLocator(this, {
    page,
    primary: page.getByRole("button", { name: buttonName, exact: true }),
    primaryType: "role",
    primaryExpression: `getByRole("button", { name: ${JSON.stringify(buttonName)}, exact: true })`,
    candidates: [...buttonCandidates(page, buttonName), ...textCandidates(page, buttonName)],
    name: buttonName,
    role: "button",
    kind: "control",
    step: `submit "${buttonName}"`,
    actionType: "submit",
  });
  await button.click();
  await settle(page);
});

When("the user waits until {string} is displayed", async function (text) {
  await assertVisibleText(pageFor(this), text);
});

Then("the user sees {string}", async function (text) {
  await assertVisibleText(pageFor(this), text);
});

Then("the application displays {string}", async function (text) {
  await assertVisibleText(pageFor(this), text);
});

Then("the user sees the {string} field", async function (fieldName) {
  await findField(this, fieldName);
});

Then("the user sees the {string} button", async function (buttonName) {
  const page = pageFor(this);
  await waitForVisibleWithin(() => buttonCandidates(page, buttonName), `button "${buttonName}"`, WAIT_TIMEOUT);
});

Then("the user does not see {string}", async function (text) {
  const page = pageFor(this);
  await page.waitForTimeout(500);
  const visible = await firstVisible(textCandidates(page, text));
  if (visible) throw new Error(`Expected "${text}" not to be visible.`);
});

Then("the page address contains {string}", async function (fragment) {
  const page = pageFor(this);
  const deadline = Date.now() + WAIT_TIMEOUT;
  while (!page.url().includes(fragment)) {
    if (Date.now() > deadline) throw new Error(`Expected the page address to contain "${fragment}" but it was ${page.url()}.`);
    await page.waitForTimeout(250);
  }
});
