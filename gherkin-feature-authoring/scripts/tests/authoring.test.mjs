import { test } from "node:test";
import assert from "node:assert/strict";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, cpSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { appSlugFromUrl, workflowSlug, slugify } from "../slugify.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE_DISCOVERY = join(__dirname, "fixtures/fictional-discovery.json");
const GOLDEN_DIR = join(__dirname, "fixtures/golden-output");
const VERIFY_SCRIPT = join(__dirname, "../verify-features.mjs");
const GENERATE_SCRIPT = join(__dirname, "../generate-features.mjs");

test("slugify and appSlugFromUrl are deterministic", () => {
  assert.equal(slugify("Authenticated user views dashboard"), "authenticated-user-views-dashboard");
  assert.equal(appSlugFromUrl("https://example.test/app"), "example");
  assert.equal(
    workflowSlug("Authenticated user views dashboard", "wg-view-dashboard"),
    "authenticated-user-views-dashboard"
  );
});

test("fictional discovery has schema 1.0.0", () => {
  const doc = JSON.parse(readFileSync(FIXTURE_DISCOVERY, "utf8"));
  assert.equal(doc.schemaVersion, "1.0.0");
  assert.ok(doc.workflowGoals.length >= 1);
});

test("verify-features passes on golden output", () => {
  const dir = mkdtempSync(join(tmpdir(), "gherkin-golden-"));
  try {
    cpSync(GOLDEN_DIR, dir, { recursive: true });
    const result = spawnSync(process.execPath, [VERIFY_SCRIPT, dir], {
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr || result.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("generate-features reproduces the golden feature and passes verification", () => {
  const dir = mkdtempSync(join(tmpdir(), "gherkin-generate-"));
  const output = join(dir, "out");
  try {
    const generated = spawnSync(process.execPath, [GENERATE_SCRIPT, FIXTURE_DISCOVERY, "--output", output], {
      encoding: "utf8",
    });
    assert.equal(generated.status, 0, generated.stderr || generated.stdout);
    const withoutProvenance = (text) => text.replace(/^# Provenance:.*\r?\n/m, "").replace(/\r\n/g, "\n").trim();
    const file = "authenticated-user-views-dashboard.feature";
    assert.equal(
      withoutProvenance(readFileSync(join(output, file), "utf8")),
      withoutProvenance(readFileSync(join(GOLDEN_DIR, file), "utf8"))
    );
    const verified = spawnSync(process.execPath, [VERIFY_SCRIPT, output, "--discovery", FIXTURE_DISCOVERY], {
      encoding: "utf8",
    });
    assert.equal(verified.status, 0, verified.stderr || verified.stdout);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("generated steps only use phrases the Gherkin runner defines", () => {
  const stepsSource = readFileSync(join(__dirname, "../../../qa-engine/gherkin-steps.mjs"), "utf8");
  const patterns = [...stepsSource.matchAll(/(?:Given|When|Then)\("([^"]+)"/g)].map(([, expression]) =>
    new RegExp(`^${expression.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\\\{string\\\}/g, '"[^"]*"')}$`)
  );
  const generatorSource = readFileSync(GENERATE_SCRIPT, "utf8");
  const templates = [...generatorSource.matchAll(/text = `([^`]+)`/g)]
    .map(([, template]) => template.replace(/\$\{[^}]+\}/g, "x"))
    .concat(["the user is authenticated", "the user is on the application entry page"]);
  for (const template of templates) {
    assert.ok(patterns.some((pattern) => pattern.test(template)), `No step definition matches: ${template}`);
  }
});

test("verify-features fails when provenance is missing", () => {
  const dir = mkdtempSync(join(tmpdir(), "gherkin-bad-"));
  try {
    cpSync(GOLDEN_DIR, dir, { recursive: true });
    const bad = readFileSync(join(dir, "authenticated-user-views-dashboard.feature"), "utf8").replace(
      /^# Provenance:.*\r?\n/m,
      ""
    );
    writeFileSync(join(dir, "authenticated-user-views-dashboard.feature"), bad);
    const result = spawnSync(process.execPath, [VERIFY_SCRIPT, dir], {
      encoding: "utf8",
    });
    assert.notEqual(result.status, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
