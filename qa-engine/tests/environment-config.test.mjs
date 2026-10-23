import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  ENVIRONMENT_CONFIG_EXAMPLE_PATH,
  loadEnvironmentsConfig,
  resolveEnvironment,
  resolveEnvironmentCredentials,
  sanitizeReportUrl,
  validateEnvironmentName,
} from "../environment-config.mjs";
import { writeExecutionReport } from "../execution-report.mjs";

function createConfig(t, environments) {
  const directory = mkdtempSync(join(tmpdir(), "qa-environments-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const configPath = join(directory, "environments.json");
  writeFileSync(configPath, JSON.stringify(environments));
  return configPath;
}

test("the sample matrix loads with QA as the default and credentials as references", () => {
  const environments = loadEnvironmentsConfig(ENVIRONMENT_CONFIG_EXAMPLE_PATH);
  const selected = resolveEnvironment(undefined, ENVIRONMENT_CONFIG_EXAMPLE_PATH);

  assert.deepEqual(Object.keys(environments), ["qa", "staging", "production"]);
  assert.equal(selected.name, "qa");
  assert.deepEqual(selected.credentials, {
    usernameEnv: "QA_ADMIN_USERNAME",
    passwordEnv: "QA_ADMIN_PASSWORD",
  });
  assert.match(selected.baseUrl, /\.invalid$/);
});

test("unknown environments fail with the supported names", () => {
  assert.throws(
    () => validateEnvironmentName("development"),
    /Unknown environment\. Supported environments: qa, staging, production\./,
  );
});

test("configuration validation requires all supported environments", (t) => {
  const environments = JSON.parse(readFileSync(ENVIRONMENT_CONFIG_EXAMPLE_PATH, "utf8"));
  delete environments.production;
  const configPath = createConfig(t, environments);

  assert.throws(
    () => loadEnvironmentsConfig(configPath),
    /missing "production"/,
  );
});

test("a local qa.config.local.json environment overrides the QA matrix entry", (t) => {
  const configPath = createConfig(t, {
    environment: {
      name: "qa",
      baseUrl: "https://qa.example.com",
      credentialSources: {
        admin: {
          usernameEnv: "QA_ADMIN_USERNAME",
          passwordEnv: "QA_ADMIN_PASSWORD",
        },
      },
    },
  });
  const environment = resolveEnvironment("qa", undefined, configPath);

  assert.equal(environment.name, "qa");
  assert.equal(environment.baseUrl, "https://qa.example.com");
  assert.deepEqual(environment.credentials, {
    usernameEnv: "QA_ADMIN_USERNAME",
    passwordEnv: "QA_ADMIN_PASSWORD",
  });
});

test("credentials resolve only from the referenced environment variables", () => {
  const environment = {
    name: "staging",
    credentials: {
      usernameEnv: "STAGING_ADMIN_USERNAME",
      passwordEnv: "STAGING_ADMIN_PASSWORD",
    },
  };

  assert.deepEqual(
    resolveEnvironmentCredentials(environment, {
      STAGING_ADMIN_USERNAME: "test-user",
      STAGING_ADMIN_PASSWORD: "test-password",
    }),
    {
      username: "test-user",
      password: "test-password",
      usernameEnv: "STAGING_ADMIN_USERNAME",
      passwordEnv: "STAGING_ADMIN_PASSWORD",
    },
  );
  assert.throws(
    () => resolveEnvironmentCredentials(environment, {}),
    /STAGING_ADMIN_USERNAME, STAGING_ADMIN_PASSWORD/,
  );
});

test("report URLs omit user information, query strings, and fragments", () => {
  assert.equal(
    sanitizeReportUrl("https://user:password@example.test/app?token=private#section"),
    "https://example.test/app",
  );
});

test("execution reports include environment metadata without leaking URL data", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "qa-environment-report-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(join(directory, "cucumber.json"), "[]");
  writeFileSync(join(directory, "run.json"), JSON.stringify({
    runId: "environment-report",
    url: "https://user:password@example.test/app?token=private#section",
    baseUrl: "https://user:password@example.test/app?token=private#section",
    environmentName: "staging",
    credentialSources: {
      usernameEnv: "STAGING_ADMIN_USERNAME",
      passwordEnv: "STAGING_ADMIN_PASSWORD",
    },
  }));

  const { reportPath, htmlPath } = writeExecutionReport(directory);
  const report = readFileSync(reportPath, "utf8");
  const html = readFileSync(htmlPath, "utf8");

  for (const output of [report, html]) {
    assert.match(output, /staging/);
    assert.match(output, /STAGING_ADMIN_USERNAME/);
    assert.match(output, /STAGING_ADMIN_PASSWORD/);
    assert.match(output, /https:\/\/example\.test\/app/);
    assert.doesNotMatch(output, /user:password@|token=private|#section/);
  }
});
