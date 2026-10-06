#!/usr/bin/env node

import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const projectRoot = process.cwd();

const generatedFolders = [
  "workflow-discovery-runs",
  "feature_specs",
  "qa-runs",
  "artifacts",
];

const localProjectFiles = [
  "project-config/qa.config.local.json",
  "project-config/data/test-credentials.json",
  ".env.local",
];

function clearFolder(folderPath) {
  if (!existsSync(folderPath)) return;

  const entries = readdirSync(folderPath, { withFileTypes: true });
  for (const entry of entries) {
    const targetPath = join(folderPath, entry.name);
    rmSync(targetPath, { recursive: true, force: true });
  }
}

function removeFile(filePath) {
  if (existsSync(filePath)) {
    rmSync(filePath, { force: true });
  }
}

console.log("\n=== Reset QA project data ===\n");
console.log("This removes generated project data and local app-specific files without deleting the framework itself.\n");

for (const folderName of generatedFolders) {
  const folderPath = join(projectRoot, folderName);
  if (existsSync(folderPath)) {
    clearFolder(folderPath);
    console.log(`✓ Cleared: ${folderName}/`);
  }
}

for (const fileName of localProjectFiles) {
  const filePath = join(projectRoot, fileName);
  const existed = existsSync(filePath);
  removeFile(filePath);
  if (existed) {
    console.log(`✓ Removed: ${fileName}`);
  }
}

console.log("\nProject reset complete.");
console.log("Next step: update project-config/qa.config.json or run npm run setup for a new application.");
console.log("Framework code remains intact; only project-specific generated data was cleared.\n");
