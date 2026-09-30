import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { After, Before, Given, Then, When, setDefaultTimeout } from "@cucumber/cucumber";
import { screenshotName } from "./execution-report.mjs";
import { passwordFieldVisible, resolveCredentials, submitNativeLogin, waitForLoginForm } from "./login.mjs";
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

function pageFor(world) {
  if (!world.page) throw new Error("The Playwright page is not available.");
  return world.page;
}

function waitForFirstVisible(candidatesFn, description) {
  return waitForVisibleWithin(candidatesFn, description, WAIT_TIMEOUT);
}

// Every lookup below polls for visibility, so a short network-idle grace period is enough;
// many single-page applications never become fully idle.
async function settle(page) {
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 1500 }).catch(() => {});
}

async function findField(page, name) {
  return waitForFirstVisible(() => fieldCandidates(page, name), `field "${name}"`);
}

async function assertVisibleText(page, text) {
  await waitForFirstVisible(() => textCandidates(page, text), `text "${text}"`);
}

// The runner creates a per-run directory; direct cucumber-js invocations fall back to qa-runs/.
const RUN_DIR = process.env.QA_RUN_DIR || "qa-runs";

Before(async function () {
  mkdirSync(RUN_DIR, { recursive: true });
  if (!process.env.QA_BASE_URL) throw new Error("QA_BASE_URL is not set. Use npm run gherkin -- --url <url>.");
  const headed = process.env.QA_HEADED === "true";
  this.browser = await chromium.launch({ headless: !headed });
  const contextOptions = process.env.QA_STORAGE_STATE
    ? { storageState: process.env.QA_STORAGE_STATE }
    : {};
  this.context = await this.browser.newContext(contextOptions);
  this.page = await this.context.newPage();
  this.baseUrl = process.env.QA_BASE_URL;
  await this.page.goto(this.baseUrl, { waitUntil: "domcontentloaded", timeout: 60000 });
});

After(async function (scenario) {
  if (scenario.result?.status === "FAILED" && this.page) {
    const file = screenshotName(scenario.gherkinDocument?.feature?.name, scenario.pickle.name);
    await this.page.screenshot({ path: join(RUN_DIR, file), fullPage: true }).catch(() => {});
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
  const control = await waitForFirstVisible(() => controlCandidates(page, controlName), `control "${controlName}"`);
  await control.click();
  await settle(page);
});

When("the user selects {string} from {string}", async function (option, fieldName) {
  const page = pageFor(this);
  const field = await findField(page, fieldName);
  const tagName = await field.evaluate((element) => element.tagName.toLowerCase());
  if (tagName === "select") {
    await field.selectOption({ label: option });
  } else {
    await field.click();
    const choice = await waitForFirstVisible(
      () => [page.getByRole("option", { name: option, exact: true }), page.getByText(option, { exact: true })],
      `option "${option}"`
    );
    await choice.click();
  }
  await settle(page);
});

When("the user enters {string} in the {string} field", async function (value, fieldName) {
  await (await findField(pageFor(this), fieldName)).fill(value);
});

When("the user enters the approved username in the {string} field", async function (fieldName) {
  const { username, usernameEnv } = resolveCredentials();
  if (!username) throw new Error(`Set ${usernameEnv} or authentication.username in qa.config.local.json.`);
  await (await findField(pageFor(this), fieldName)).fill(username);
});

When("the user enters the approved test value in the {string} field", async function (fieldName) {
  const { password, passwordEnv } = resolveCredentials();
  if (!password) throw new Error(`Set ${passwordEnv} in .env.local or the environment.`);
  await (await findField(pageFor(this), fieldName)).fill(password);
});

When("the user enters an invalid test value in the {string} field", async function (fieldName) {
  await (await findField(pageFor(this), fieldName)).fill(`invalid-${Date.now()}`);
});

When("the user clears the {string} field", async function (fieldName) {
  await (await findField(pageFor(this), fieldName)).fill("");
});

When("the user submits the {string}", async function (buttonName) {
  const page = pageFor(this);
  const button = await waitForFirstVisible(
    () => [...buttonCandidates(page, buttonName), page.getByRole("button", { name: buttonName })],
    `button "${buttonName}"`
  );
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
  await findField(pageFor(this), fieldName);
});

Then("the user sees the {string} button", async function (buttonName) {
  const page = pageFor(this);
  await waitForFirstVisible(() => buttonCandidates(page, buttonName), `button "${buttonName}"`);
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
