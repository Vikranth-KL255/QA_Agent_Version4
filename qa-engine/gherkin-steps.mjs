import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { After, Before, Given, Then, When } from "@cucumber/cucumber";

function pageFor(world) {
  if (!world.page) throw new Error("The Playwright page is not available.");
  return world.page;
}

async function findFirst(candidates, description) {
  for (const candidate of candidates) {
    if (await candidate.count()) return candidate;
  }
  throw new Error(`Could not find ${description}.`);
}

Before(async function () {
  mkdirSync("qa-runs", { recursive: true });
  this.browser = await chromium.launch({ headless: process.env.QA_HEADED !== "true" });
  const contextOptions = process.env.QA_STORAGE_STATE
    ? { storageState: process.env.QA_STORAGE_STATE }
    : {};
  this.context = await this.browser.newContext(contextOptions);
  this.page = await this.context.newPage();
  this.baseUrl = process.env.QA_BASE_URL;
});

After(async function (scenario) {
  if (scenario.result?.status === "FAILED" && this.page) {
    await this.page.screenshot({ path: `qa-runs/gherkin-failure-${Date.now()}.png`, fullPage: true });
  }
  await this.context?.close();
  await this.browser?.close();
});

Given("the user is authenticated", async function () {
  if (!process.env.QA_STORAGE_STATE) {
    throw new Error("Authentication requires --storage-state with an approved Playwright session.");
  }
  await pageFor(this).goto(this.baseUrl);
});

Given("the user is on the {string} page", async function (pageName) {
  const target = /^https?:\/\//i.test(pageName)
    ? pageName
    : new URL(pageName.startsWith("/") ? pageName : `/${pageName}`, this.baseUrl).toString();
  await pageFor(this).goto(target);
});

When("the user selects {string}", async function (controlName) {
  const page = pageFor(this);
  const control = await findFirst(
    [
      page.getByRole("button", { name: controlName, exact: true }),
      page.getByRole("link", { name: controlName, exact: true }),
      page.getByRole("tab", { name: controlName, exact: true }),
      page.getByText(controlName, { exact: true }),
    ],
    `control "${controlName}"`
  );
  await control.click();
});

When("the user enters {string} in the {string} field", async function (value, fieldName) {
  const page = pageFor(this);
  const field = await findFirst(
    [page.getByLabel(fieldName, { exact: true }), page.getByPlaceholder(fieldName, { exact: true })],
    `field "${fieldName}"`
  );
  await field.fill(value);
});

Then("the user sees {string}", async function (text) {
  await assertVisibleText(pageFor(this), text);
});

Then("the application displays {string}", async function (text) {
  await assertVisibleText(pageFor(this), text);
});

async function assertVisibleText(page, text) {
  const element = page.getByText(text, { exact: true });
  await element.waitFor({ state: "visible" });
  assert.equal(await element.isVisible(), true, `Expected "${text}" to be visible.`);
}