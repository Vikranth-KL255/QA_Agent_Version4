import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const resetScript = join(projectRoot, "scripts", "reset-project.mjs");

test("project reset clears generated data and preserves repository skills", () => {
  const fixtureRoot = mkdtempSync(join(tmpdir(), "qa-project-reset-"));
  const skillPath = join(fixtureRoot, ".github", "skills", "taste", "SKILL.md");
  const generatedFile = join(fixtureRoot, "feature_specs", "old.feature");
  const skillContent = "---\nname: taste\n---\nTaste skill fixture.\n";

  try {
    mkdirSync(dirname(skillPath), { recursive: true });
    mkdirSync(dirname(generatedFile), { recursive: true });
    writeFileSync(skillPath, skillContent);
    writeFileSync(generatedFile, "old project data");

    const result = spawnSync(process.execPath, [resetScript], {
      cwd: fixtureRoot,
      encoding: "utf8",
    });

    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.equal(readFileSync(skillPath, "utf8"), skillContent);
    assert.equal(existsSync(generatedFile), false);
  } finally {
    rmSync(fixtureRoot, { recursive: true, force: true });
  }
});
