import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { buildLocator, validateExpression, isApprovedExpression } from "../locator-utils.mjs";
import { validateSubset } from "../schema-validate-subset.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(__dirname, "fixtures/fictional-discovery.json");
const SCHEMA = join(__dirname, "../../assets/discovery.schema.json");
const VALIDATE_SCRIPT = join(__dirname, "../validate-discovery.mjs");
const RENDER_SCRIPT = join(__dirname, "../render-report.mjs");

test("buildLocator role strategy", () => {
  const { expression } = buildLocator({
    strategy: "role",
    role: "button",
    name: "Save",
  });
  assert.equal(expression, 'page.get_by_role("button", name="Save")');
  assert.ok(isApprovedExpression(expression));
});

test("validateExpression rejects blind first()", () => {
  assert.throws(() => validateExpression('page.get_by_role("button").first()'));
});

test("fictional fixture passes schema subset", () => {
  const doc = JSON.parse(readFileSync(FIXTURE, "utf8"));
  const schema = JSON.parse(readFileSync(SCHEMA, "utf8"));
  const errors = validateSubset(doc, schema, schema, "$");
  assert.equal(errors.length, 0, errors.join("\n"));
});

test("validate-discovery.mjs exits 0 on fictional fixture", () => {
  const result = spawnSync(process.execPath, [VALIDATE_SCRIPT, FIXTURE], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /OK/);
});

test("render-report.mjs writes WORKFLOW REPORT.md", () => {
  const dir = mkdtempSync(join(tmpdir(), "wf-disc-"));
  const jsonPath = join(dir, "discovery.json");
  writeFileSync(jsonPath, readFileSync(FIXTURE, "utf8"));
  const result = spawnSync(process.execPath, [RENDER_SCRIPT, jsonPath], {
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const reportPath = join(dir, "WORKFLOW REPORT.md");
  assert.ok(existsSync(reportPath));
  const content = readFileSync(reportPath, "utf8");
  assert.match(content, /run-fictional-001/);
  assert.match(content, /Dashboard/);
});

test("render-report refuses overwrite without flag", () => {
  const dir = mkdtempSync(join(tmpdir(), "wf-disc-"));
  const jsonPath = join(dir, "discovery.json");
  writeFileSync(jsonPath, readFileSync(FIXTURE, "utf8"));
  spawnSync(process.execPath, [RENDER_SCRIPT, jsonPath], { encoding: "utf8" });
  const second = spawnSync(process.execPath, [RENDER_SCRIPT, jsonPath], {
    encoding: "utf8",
  });
  assert.equal(second.status, 1);
});
