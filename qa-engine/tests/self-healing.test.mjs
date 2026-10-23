import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  redactDiagnosticData,
  redactDiagnosticText,
  SelfHealingLocatorService,
} from "../self-healing.mjs";

function element({ role = "", text = "", ariaLabel = "", placeholder = "", labels = [] } = {}) {
  return {
    tagName: role === "button" ? "BUTTON" : "INPUT",
    textContent: text,
    innerText: text,
    labels: labels.map((label) => ({ innerText: label })),
    getAttribute(name) {
      return ({
        role,
        "aria-label": ariaLabel,
        title: "",
        placeholder,
        "data-testid": "",
        "data-test-id": "",
        type: "text",
      })[name] || "";
    },
    hasAttribute() {
      return false;
    },
  };
}

function locator(items) {
  return {
    count: async () => items.length,
    nth: (index) => ({
      isVisible: async () => true,
      isEnabled: async () => true,
      evaluate: async (callback) => callback(items[index]),
    }),
  };
}

function fakePage(locatorMap) {
  return {
    url: () => "https://example.test/search?session=hidden#fragment",
    title: async () => "Search",
    evaluate: async () => "button | Search",
    screenshot: async ({ path }) => writeFileSync(path, "masked screenshot"),
    locator: () => locator([]),
    getByRole: (role, { name }) => locator(locatorMap[`role:${role}:${name}`] || []),
    getByLabel: (name) => locator(locatorMap[`label:${name}`] || []),
    getByPlaceholder: (name) => locator(locatorMap[`placeholder:${name}`] || []),
    getByText: (name) => typeof name === "string" ? locator(locatorMap[`text:${name}`] || []) : locator([]),
    getByTestId: (name) => locator(locatorMap[`testId:${name}`] || []),
    context: () => ({
      tracing: {
        start: async () => {},
        stop: async ({ path }) => writeFileSync(path, "trace"),
      },
    }),
  };
}

function temporaryRun() {
  return mkdtempSync(join(tmpdir(), "qa-self-healing-"));
}

const request = (page, runDir, step = 'select control "Search"') => ({
  page,
  primary: locator([]),
  primaryType: "role",
  primaryExpression: 'getByRole("button", { name: "Search", exact: true })',
  expected: { name: "Search", role: "button" },
  kind: "control",
  step,
  scenario: "Search stays available",
  actionType: "click",
  timeout: 0,
  runDir,
});

test("safe replacement succeeds and unchanged business assertion still passes", async () => {
  const runDir = temporaryRun();
  try {
    const replacement = element({ role: "button", text: "Search", ariaLabel: "Search" });
    const service = new SelfHealingLocatorService({ mode: "safe-auto", minConfidence: 0.72, runDir });
    const result = await service.resolve({
      ...request(fakePage({ "label:Search": [replacement] }), runDir),
    });

    assert.equal(result.decision.status, "applied");
    assert.equal(await result.locator.evaluate((target) => target.innerText), "Search");
    assert.equal(result.decision.url, "https://example.test/search");
    assert.ok(result.decision.screenshot);
    assert.ok(result.decision.trace);
    assert.ok(readFileSync(result.decision.proposalPath, "utf8").includes("replacementLocator"));
  } finally {
    rmSync(runDir, { recursive: true, force: true });
  }
});

test("an exact placeholder can provide the business-intent match for a field", async () => {
  const runDir = temporaryRun();
  try {
    const field = element({ placeholder: "Search" });
    const service = new SelfHealingLocatorService({ mode: "safe-auto", minConfidence: 0.72, runDir });
    const result = await service.resolve({
      ...request(fakePage({ "placeholder:Search": [field] }), runDir),
      expected: { name: "Search", role: "textbox" },
      kind: "field",
      actionType: "fill",
    });

    assert.equal(result.decision.status, "applied");
    assert.equal(result.decision.replacementLocator.type, "placeholder");
    assert.equal(result.decision.scoreFactors.placeholder, true);
  } finally {
    rmSync(runDir, { recursive: true, force: true });
  }
});

test("ambiguous visible candidates are rejected", async () => {
  const runDir = temporaryRun();
  try {
    const matches = [
      element({ role: "button", text: "Search", ariaLabel: "Search" }),
      element({ role: "button", text: "Search", ariaLabel: "Search" }),
    ];
    const service = new SelfHealingLocatorService({ mode: "safe-auto", minConfidence: 0.5, runDir });
    await assert.rejects(
      service.resolve({
        ...request(fakePage({
          "role:button:Search": matches,
          "label:Search": matches,
          "text:Search": matches,
        }), runDir),
      }),
      /did not apply a locator repair/
    );
    const [decisionFile] = (await import("node:fs")).readdirSync(join(runDir, "self-healing"))
      .filter((file) => file.endsWith(".json"));
    const decision = JSON.parse(readFileSync(join(runDir, "self-healing", decisionFile), "utf8"));
    assert.equal(decision.status, "rejected");
    assert.equal(decision.replacementLocator, null);
  } finally {
    rmSync(runDir, { recursive: true, force: true });
  }
});

test("destructive submit action is never auto-healed", async () => {
  const runDir = temporaryRun();
  try {
    const replacement = element({ role: "button", text: "Delete", ariaLabel: "Delete" });
    const service = new SelfHealingLocatorService({ mode: "safe-auto", minConfidence: 0.5, runDir });
    let actionPerformed = false;
    await assert.rejects(
      service.resolve({
        ...request(fakePage({ "role:button:Delete": [replacement] }), runDir, 'submit "Delete"'),
        expected: { name: "Delete", role: "button" },
        actionType: "submit",
      }).then(() => {
        actionPerformed = true;
      }),
      /did not apply a locator repair/
    );
    assert.equal(actionPerformed, false);
    const [decisionFile] = (await import("node:fs")).readdirSync(join(runDir, "self-healing"))
      .filter((file) => file.endsWith(".json"));
    const decision = JSON.parse(readFileSync(join(runDir, "self-healing", decisionFile), "utf8"));
    assert.equal(decision.status, "approval-required");
    assert.equal(decision.reason, "destructive action requires explicit approval");
  } finally {
    rmSync(runDir, { recursive: true, force: true });
  }
});

test("a uniquely matched hidden or disabled original locator is not healed", async () => {
  const runDir = temporaryRun();
  try {
    const service = new SelfHealingLocatorService({ mode: "safe-auto", runDir });
    const primary = {
      count: async () => 1,
      nth: () => ({ isVisible: async () => false, isEnabled: async () => true }),
    };
    await assert.rejects(
      service.resolve({
        ...request(fakePage({
          "role:button:Search": [element({ role: "button", text: "Search" })],
        }), runDir),
        primary,
      }),
      /not visible and enabled/
    );
    assert.equal(existsSync(join(runDir, "self-healing")), false);
  } finally {
    rmSync(runDir, { recursive: true, force: true });
  }
});

test("diagnostic redaction removes sensitive values and URL query data", () => {
  const output = redactDiagnosticText(
    "https://example.test/path?access_token=hidden#fragment alice@example.test code 1234",
    ["alice@example.test"]
  );
  assert.equal(output.includes("access_token"), false);
  assert.equal(output.includes("hidden"), false);
  assert.equal(output.includes("alice@example.test"), false);
  assert.equal(output.includes("1234"), false);
  assert.ok(output.includes("https://example.test/path"));

  const cucumberData = redactDiagnosticData({
    name: "alice@example.test",
    steps: [{ keyword: "When", name: "enter 1234" }],
  }, ["alice@example.test"]);
  assert.deepEqual(Object.keys(cucumberData), ["name", "steps"]);
  assert.equal(cucumberData.name.includes("alice@example.test"), false);
  assert.equal(cucumberData.steps[0].name.includes("1234"), false);
});
