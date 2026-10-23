import { randomUUID } from "node:crypto";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const SELF_HEALING_MODES = ["off", "observe", "safe-auto", "approval-required"];

const DESTRUCTIVE_ACTION = /\b(payments?|pay|paid|refund(?:s|ed)?|delet(?:e|es|ed|ion)|remov(?:e|es|ed)|submi(?:t|ts|tted)|finali[sz](?:e|es|ed|ation)|permissions?|roles?|user creation|create user|add user|new user|new password|confirm password|password reset|reset password|password change|change password|production update|update production|save|create|update|apply|confirm|publish|activate|deactivate|grant(?:s|ed)?|revok(?:e|es|ed))\b/i;
const SCORE_WEIGHTS = {
  roleMatch: 0.2,
  businessIntentMatch: 0.35,
  corroboratingIntent: 0.2,
  contextMatch: 0.05,
  visible: 0.1,
  unique: 0.1,
};

function safeUrl(value) {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return "[unavailable]";
  }
}

function secretsFromEnvironment(additionalValues = []) {
  return [...new Set([
    ...Object.entries(process.env)
    .filter(([name, value]) => value && /PASSWORD|PASSWD|SECRET|TOKEN|OTP|CREDENTIAL|AUTH|API_KEY|USERNAME|EMAIL/i.test(name))
    .map(([, value]) => value)
    .filter(Boolean),
    ...additionalValues.filter((value) => typeof value === "string" && value.length > 0),
  ])];
}

function redact(value, secrets = secretsFromEnvironment()) {
  let result = String(value ?? "")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[REDACTED_EMAIL]")
    .replace(/\b(?:\+?\d[\d ().-]{7,}\d)\b/g, "[REDACTED_PHONE]")
    .replace(/\b\d{4,}\b/g, "[REDACTED_NUMBER]")
    .replace(/https?:\/\/[^\s"'<>]+/gi, (target) => {
      try {
        const url = new URL(target);
        url.username = "";
        url.password = "";
        url.search = "";
        url.hash = "";
        return url.toString();
      } catch {
        return "[REDACTED_URL]";
      }
    });
  for (const secret of secrets) result = result.split(secret).join("[REDACTED]");
  return result;
}

export function getSensitiveValues(additionalValues = []) {
  return secretsFromEnvironment(additionalValues);
}

export function redactDiagnosticText(value, additionalValues = []) {
  return redact(value, secretsFromEnvironment(additionalValues));
}

export function redactDiagnosticData(value, additionalValues = []) {
  if (typeof value === "string") return redactDiagnosticText(value, additionalValues);
  if (Array.isArray(value)) return value.map((item) => redactDiagnosticData(item, additionalValues));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [
      key,
      redactDiagnosticData(item, additionalValues),
    ]));
  }
  return value;
}

function exactMatch(value, expected) {
  return Boolean(expected) && String(value ?? "").trim() === expected;
}

function inferredRole(element) {
  const explicit = element.getAttribute("role");
  if (explicit) return explicit;
  const tag = element.tagName.toLowerCase();
  if (tag === "button") return "button";
  if (tag === "a" && element.hasAttribute("href")) return "link";
  if (tag === "textarea") return "textbox";
  if (tag === "select") return "combobox";
  if (tag === "input") {
    const type = (element.getAttribute("type") || "text").toLowerCase();
    if (["button", "submit", "reset"].includes(type)) return "button";
    if (["checkbox", "radio"].includes(type)) return type;
    return "textbox";
  }
  return "";
}

async function inspectCandidate(locator, expected, contextLocator) {
  const count = await locator.count();
  const eligible = [];
  for (let index = 0; index < count; index += 1) {
    const item = locator.nth(index);
    if (!(await item.isVisible()) || !(await item.isEnabled())) continue;
    eligible.push(item);
  }
  const matches = [];
  for (const item of eligible) {
    const details = await item.evaluate((element) => {
      const labels = element.labels ? [...element.labels].map((label) => label.innerText.trim()) : [];
      return {
        role: element.getAttribute("role") || "",
        tagName: element.tagName.toLowerCase(),
        ariaLabel: element.getAttribute("aria-label") || "",
        title: element.getAttribute("title") || "",
        labels,
        placeholder: element.getAttribute("placeholder") || "",
        testId: element.getAttribute("data-testid") || element.getAttribute("data-test-id") || "",
        text: (element.innerText || element.textContent || "").trim().replace(/\s+/g, " ").slice(0, 300),
      };
    });
    const role = details.role || await item.evaluate(inferredRole);
    const contextMatch = contextLocator ? await contextLocator.locator(":scope").count() > 0 : null;
    const evidence = {
      roleMatch: expected.role
        ? (Array.isArray(expected.role) ? expected.role.includes(role) : role === expected.role)
        : null,
      accessibleNameMatch: [details.ariaLabel, details.title, ...details.labels, details.text]
        .some((value) => exactMatch(value, expected.name)),
      labelMatch: details.labels.some((value) => exactMatch(value, expected.name)),
      placeholderMatch: exactMatch(details.placeholder, expected.name),
      textMatch: exactMatch(details.text, expected.name),
      testIdMatch: exactMatch(details.testId, expected.testId || expected.name),
      contextMatch: contextMatch == null ? null : Boolean(contextMatch),
      visible: true,
      unique: eligible.length === 1,
    };
    const normalized = {
      role: evidence.roleMatch,
      accessibleName: evidence.accessibleNameMatch,
      label: evidence.labelMatch,
      placeholder: evidence.placeholderMatch,
      text: evidence.textMatch,
      testId: evidence.testIdMatch,
      context: evidence.contextMatch,
      visible: evidence.visible,
      unique: evidence.unique,
    };
    const intentMatches = [
      evidence.accessibleNameMatch,
      evidence.labelMatch,
      evidence.placeholderMatch,
      evidence.textMatch,
      evidence.testIdMatch,
    ].filter(Boolean).length;
    normalized.businessIntent = intentMatches > 0;
    normalized.corroboratingIntent = Math.min(1, Math.max(0, intentMatches - 1) / 4);
    const scoreEvidence = {
      roleMatch: evidence.roleMatch,
      businessIntentMatch: intentMatches > 0,
      corroboratingIntent: normalized.corroboratingIntent,
      contextMatch: evidence.contextMatch,
      visible: evidence.visible,
      unique: evidence.unique,
    };
    const score = Object.entries(SCORE_WEIGHTS).reduce((total, [factor, weight]) => {
      const value = scoreEvidence[factor];
      return total + (value == null ? 0.5 : Number(value)) * weight;
    }, 0);
    const intentMatch = intentMatches > 0;
    matches.push({
      locator: item,
      score,
      factors: normalized,
      intentMatch,
      description: redact(details.text || details.ariaLabel || details.testId || expected.name),
      metadata: details,
    });
  }
  return { count, matches };
}

function locatorFailureReason(results) {
  if (results.primaryCount > 1) return "primary locator matched multiple elements";
  return "primary locator found no visible enabled element";
}

function makeCandidate(page, expected, kind, contextLocator, approvedAlternatives = []) {
  const root = contextLocator || page;
  const candidates = [];
  const add = (strategy, locator, expression) => candidates.push({ strategy, locator, expression });
  const roles = expected.role
    ? (Array.isArray(expected.role) ? expected.role : [expected.role])
    : kind === "field"
      ? ["textbox", "combobox"]
      : ["button", "link", "tab", "menuitem", "option"];

  for (const role of roles) {
    add("role", root.getByRole(role, { name: expected.name, exact: true }), `getByRole(${JSON.stringify(role)}, { name: ${JSON.stringify(expected.name)}, exact: true })`);
  }
  add("label", root.getByLabel(expected.name, { exact: true }), `getByLabel(${JSON.stringify(expected.name)}, { exact: true })`);
  add("placeholder", root.getByPlaceholder(expected.name, { exact: true }), `getByPlaceholder(${JSON.stringify(expected.name)}, { exact: true })`);
  add("text", root.getByText(expected.name, { exact: true }), `getByText(${JSON.stringify(expected.name)}, { exact: true })`);
  add("testId", root.getByTestId(expected.testId || expected.name), `getByTestId(${JSON.stringify(expected.testId || expected.name)})`);
  for (const alternative of approvedAlternatives) {
    add(alternative.strategy || "approved-alternative", alternative.locator, alternative.expression || "approved page-object locator");
  }
  return candidates;
}

async function captureEvidence({ page, runDir, id, secrets, redactSelectors }) {
  const evidenceDir = join(runDir, "self-healing");
  mkdirSync(evidenceDir, { recursive: true });
  const domPath = join(evidenceDir, `${id}.dom.txt`);
  const screenshotPath = join(evidenceDir, `${id}.png`);
  const tracePath = join(evidenceDir, `${id}.trace.zip`);
  const domSnapshot = await page.evaluate((customSelectors) => [...document.querySelectorAll("body *")]
    .filter((element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      const sensitiveSelector = [
        "[data-sensitive]",
        "[data-private]",
        "[class*='sensitive' i]",
        ...customSelectors,
      ].join(", ");
      return rect.width > 0 && rect.height > 0 &&
        style.visibility !== "hidden" && style.display !== "none" &&
        !element.matches(sensitiveSelector) && !element.closest(sensitiveSelector);
    })
    .slice(0, 150)
    .map((element) => {
      const labels = element.labels ? [...element.labels].map((label) => label.innerText.trim()).join(" ") : "";
      const content = element.cloneNode(true);
      content.querySelectorAll([
        "input",
        "textarea",
        "select",
        "[contenteditable='true']",
        "[data-sensitive]",
        "[data-private]",
        "[class*='sensitive' i]",
        ...customSelectors,
      ].join(", "))
        .forEach((sensitive) => sensitive.remove());
      return [
        element.tagName.toLowerCase(),
        element.getAttribute("role") || "",
        element.getAttribute("aria-label") || "",
        labels,
        element.getAttribute("placeholder") || "",
        element.getAttribute("data-testid") || "",
        (content.innerText || "").trim().replace(/\s+/g, " ").slice(0, 160),
      ].filter(Boolean).join(" | ");
    })
    .filter(Boolean)
    .join("\n"), redactSelectors);
  writeFileSync(domPath, redact(domSnapshot, secrets));

  await redactedScreenshot(page, screenshotPath, secrets, redactSelectors);
  return {
    domPath,
    screenshotPath,
    tracePath,
    url: redact(safeUrl(page.url()), secrets),
    title: redact(await page.title(), secrets),
  };
}

export async function redactedScreenshot(page, screenshotPath, secrets = secretsFromEnvironment(), redactSelectors = []) {
  const masks = [
    page.locator([
      "input",
      "textarea",
      "select",
      "[contenteditable='true']",
      "[data-sensitive]",
      "[data-private]",
      "[class*='sensitive' i]",
      "[autocomplete*='one-time-code' i]",
      ...redactSelectors,
    ].join(", ")),
    page.getByText(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i),
    page.getByText(/\b(?:\+?\d[\d ().-]{7,}\d)\b/),
    page.getByText(/\b\d{4,}\b/),
    ...secrets.map((secret) => page.getByText(secret, { exact: false })),
  ];
  await page.screenshot({ path: screenshotPath, fullPage: true, mask: masks, maskColor: "#333333" });
}

export function isLocatorResolutionFailure(error) {
  const message = String(error?.message || error || "");
  return /strict mode violation|strict-mode|waiting for (?:getBy|locator|selector)|locator\.(?:count|isVisible|isEnabled)|could not find a visible/i.test(message);
}

export function isDestructiveSelfHealingAction(step, actionType, targetName = "", pageContext = "") {
  const intent = `${step || ""} ${targetName || ""}`;
  return actionType !== "read-only" && (
    DESTRUCTIVE_ACTION.test(intent) ||
    (actionType === "fill" && /\b(password|passcode|otp|one-time code|verification code)\b/i.test(intent)) ||
    /(permission|role|user|account|security|admin|production|payroll)/i.test(pageContext)
  );
}

export class SelfHealingLocatorService {
  constructor({
    mode = "off",
    minConfidence = 0.75,
    runDir = "qa-runs",
    mcpProvider,
    sensitiveValues = [],
    redactSelectors = [],
  } = {}) {
    if (!SELF_HEALING_MODES.includes(mode)) throw new Error(`Invalid self-healing mode: ${mode}`);
    if (!Number.isFinite(minConfidence) || minConfidence < 0 || minConfidence > 1) {
      throw new Error("Self-healing minimum confidence must be between 0 and 1.");
    }
    this.mode = mode;
    this.minConfidence = minConfidence;
    this.runDir = runDir;
    this.mcpProvider = mcpProvider;
    this.sensitiveValues = sensitiveValues;
    if (!Array.isArray(redactSelectors) || redactSelectors.some((selector) => typeof selector !== "string" || !selector.trim())) {
      throw new Error("Self-healing redactSelectors must be an array of non-empty CSS selectors.");
    }
    this.redactSelectors = redactSelectors;
  }

  async resolve({
    page,
    primary,
    primaryType = "business-name",
    expected,
    kind,
    step,
    scenario,
    actionType = "read-only",
    primaryExpression = "original locator",
    contextLocator,
    approvedAlternatives = [],
    onDecision = () => {},
    recentApiFailure,
    timeout = 20000,
  }) {
    if (this.mode === "off") {
      const count = await primary.count();
      if (count !== 1) throw new Error(`Could not resolve the original ${primaryType} locator for ${step}.`);
      const target = primary.nth(0);
      if (!(await target.isVisible()) || !(await target.isEnabled())) {
        throw new Error(`The original ${primaryType} locator for ${step} is not visible and enabled.`);
      }
      return { locator: target, decision: null };
    }

    const deadline = Date.now() + timeout;
    const primaryDeadline = Math.min(deadline, Date.now() + Math.min(timeout, 1500));
    let primaryCount = 0;
    let primaryWasUnusable = false;
    do {
      primaryCount = await primary.count();
      if (primaryCount === 1) {
        const original = primary.nth(0);
        if (await original.isVisible() && await original.isEnabled()) {
          return { locator: original, decision: null };
        }
        primaryWasUnusable = true;
      }
      if (primaryCount > 1) break;
      await new Promise((resolveWait) => setTimeout(resolveWait, 250));
    } while (Date.now() < primaryDeadline);

    if (this.mode === "off") throw new Error(`Could not resolve the original locator for ${step}.`);
    if (primaryCount === 1 && primaryWasUnusable) {
      throw new Error(`Self-healing was not triggered for ${step}: the original locator matched an element that is not visible and enabled.`);
    }
    if (!isLocatorResolutionFailure(new Error(primaryCount > 1 ? "strict mode violation" : "waiting for locator to resolve"))) {
      throw new Error(`Self-healing was not triggered for ${step}: failure was not a locator-resolution failure.`);
    }
    if (recentApiFailure?.()) {
      throw new Error("Self-healing was suppressed because a recent API request failed.");
    }

    const id = randomUUID();
    const secrets = secretsFromEnvironment(this.sensitiveValues);
    const errorMessages = page.locator('[role="alert"], [aria-live="assertive"], [data-testid*="error" i], [class*="error" i]');
    const visibleErrorCount = await errorMessages.count();
    for (let index = 0; index < visibleErrorCount; index += 1) {
      const error = errorMessages.nth(index);
      if (await error.isVisible()) {
        throw new Error("Self-healing was suppressed because the page contains a visible application error message.");
      }
    }
    const authenticationError = page.getByText(/invalid credentials|authentication failed|session expired|unauthorized/i);
    const authErrorCount = await authenticationError.count();
    for (let index = 0; index < authErrorCount; index += 1) {
      if (await authenticationError.nth(index).isVisible()) {
        throw new Error("Self-healing was suppressed because the page indicates an authentication failure.");
      }
    }
    const dataError = page.getByText(/record not found|data failed to load|failed to load data|unable to load data/i);
    const dataErrorCount = await dataError.count();
    for (let index = 0; index < dataErrorCount; index += 1) {
      if (await dataError.nth(index).isVisible()) {
        throw new Error("Self-healing was suppressed because the page indicates a data-loading failure.");
      }
    }
    const evidence = await captureEvidence({
      page,
      runDir: this.runDir,
      id,
      secrets,
      redactSelectors: this.redactSelectors,
    });
    let traceStarted = false;
    const candidates = makeCandidate(page, expected, kind, contextLocator, approvedAlternatives);
    const evaluated = [];
    let providerError = null;
    const providerWarnings = [];
    try {
      const sensitiveLocatorText = [step, expected.name].some((text) => {
        const value = String(text || "");
        return secrets.some((secret) => value.includes(secret)) ||
          /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b\d{4,}\b|password|passcode|otp|token|secret|credential/i.test(value);
      });
      if (sensitiveLocatorText) {
        evidence.traceError = "Trace omitted because the locator intent contains a configured secret.";
      } else {
        traceStarted = await page.context().tracing.start({
          screenshots: false,
          snapshots: false,
          sources: false,
          title: `Self-healing locator diagnosis: ${redact(step, secrets)}`,
        }).then(() => true).catch((error) => {
          evidence.traceError = redact(error.message, secrets);
          return false;
        });
      }
      for (const candidate of candidates) {
        const inspected = await inspectCandidate(candidate.locator, expected, contextLocator);
        evaluated.push({
          strategy: candidate.strategy,
          locator: redact(candidate.expression, secrets),
          ...inspected,
        });
      }

      const hasViableBuiltIn = evaluated.some(({ matches }) =>
        matches.some((match) => match.intentMatch && match.factors.visible && match.factors.unique)
      );
      if (!hasViableBuiltIn && this.mcpProvider) {
        try {
          const suggestions = await this.mcpProvider({
            expected: { ...expected, name: redact(expected.name, secrets) },
            kind,
            step: redact(step, secrets),
            url: evidence.url,
            title: evidence.title,
            domSnapshotPath: evidence.domPath,
          });
          for (const suggestion of suggestions || []) {
            if (!suggestion || typeof suggestion.name !== "string" || !suggestion.name ||
              !["role", "label", "placeholder", "text", "testId"].includes(suggestion.type) ||
              (suggestion.type === "role" && typeof suggestion.role !== "string")) {
              providerWarnings.push("MCP provider returned an unsupported locator descriptor.");
              continue;
            }
            const locator = suggestion.type === "role"
              ? page.getByRole(suggestion.role, { name: suggestion.name, exact: true })
              : suggestion.type === "label"
                ? page.getByLabel(suggestion.name, { exact: true })
                : suggestion.type === "placeholder"
                  ? page.getByPlaceholder(suggestion.name, { exact: true })
                  : suggestion.type === "text"
                    ? page.getByText(suggestion.name, { exact: true })
                    : page.getByTestId(suggestion.name);
            const inspected = await inspectCandidate(locator, expected, contextLocator);
            evaluated.push({
              strategy: "mcp-assisted",
              locator: redact(JSON.stringify(suggestion), secrets),
              ...inspected,
            });
          }
        } catch (error) {
          providerError = redact(error.message, secrets);
        }
      }
    } finally {
      if (traceStarted) await page.context().tracing.stop({ path: evidence.tracePath });
    }

    const eligible = evaluated.flatMap((candidate) =>
      candidate.matches.map((match) => ({ ...match, strategy: candidate.strategy, expression: candidate.locator }))
    ).filter((candidate) => candidate.intentMatch && candidate.factors.visible && candidate.factors.unique);
    const selected = eligible[0];
    const pageContext = `${safeUrl(page.url())} ${await page.title()} ${process.env.QA_ENVIRONMENT || ""}`;
    const destructive = isDestructiveSelfHealingAction(step, actionType, expected.name, pageContext);
    const canAutoHeal = this.mode === "safe-auto" && !destructive &&
      selected && selected.score >= this.minConfidence;
    const decision = {
      id,
      mode: this.mode,
      scenario: redact(scenario, secrets),
      step: redact(step, secrets),
      reason: destructive
        ? "destructive action requires explicit approval"
        : selected && selected.score < this.minConfidence
          ? "candidate confidence is below the configured minimum"
        : providerError
          ? "MCP-assisted locator discovery failed"
        : selected
          ? locatorFailureReason({ primaryCount })
          : "no unique visible candidate matched the business intent",
      status: canAutoHeal
        ? "applied"
        : destructive
          ? "approval-required"
          : this.mode === "safe-auto" && selected && selected.score < this.minConfidence
            ? "below-threshold"
        : this.mode === "observe"
          ? "observed"
          : selected
            ? "approval-required"
            : "rejected",
      confidence: selected?.score ?? 0,
      minimumConfidence: this.minConfidence,
      scoreFactors: selected?.factors || {},
      originalLocator: { type: redact(primaryType, secrets), expression: redact(primaryExpression, secrets) },
      replacementLocator: selected ? { type: selected.strategy, expression: selected.expression } : null,
      candidates: evaluated.map(({ strategy, locator, matches }) => ({
        strategy,
        locator,
        count: matches.length,
        candidates: matches.map(({ description, score, factors }) => ({
          description: redact(description, secrets),
          score: Number(score.toFixed(3)),
          factors,
        })),
      })),
      url: evidence.url,
      pageTitle: evidence.title,
      domSnapshot: evidence.domPath,
      screenshot: evidence.screenshotPath,
      trace: traceStarted ? evidence.tracePath : null,
      traceError: evidence.traceError || null,
      providerError,
      providerWarnings,
      timestamp: new Date().toISOString(),
      executionResult: canAutoHeal ? "pending unchanged action and scenario assertions" : "not-applied",
    };
    const decisionPath = join(this.runDir, "self-healing", `${id}.json`);
    decision.proposalPath = decisionPath;
    writeFileSync(decisionPath, `${JSON.stringify(decision, null, 2)}\n`);
    await onDecision(decision);

    if (canAutoHeal) return { locator: selected.locator, decision };
    if (this.mode === "observe") {
      throw new Error(`Self-healing observed a possible locator repair for ${step}; the original step remains failed. See ${decisionPath}.`);
    }
    throw new Error(`Self-healing did not apply a locator repair for ${step} (${decision.status}). See ${decisionPath}.`);
  }
}

export function recordSelfHealingOutcome(runDir, decision, result) {
  if (!decision) return;
  const record = { ...decision, executionResult: result };
  const decisionPath = join(runDir, "self-healing", `${decision.id}.json`);
  writeFileSync(decisionPath, `${JSON.stringify(record, null, 2)}\n`);
  appendFileSync(join(runDir, "self-healing.jsonl"), `${JSON.stringify(record)}\n`);
}

export function createHealingCandidates(page, { name, role, testId }, kind, contextLocator, approvedAlternatives) {
  return makeCandidate(page, { name, role, testId }, kind, contextLocator, approvedAlternatives);
}
