#!/usr/bin/env node

import { existsSync, copyFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readline } from "node:readline";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt) {
  return new Promise((resolve) => rl.question(prompt, resolve));
}

async function main() {
  console.log("\n=== QA Framework Project Setup ===\n");

  const configPath = "project-config/qa.config.json";
  if (existsSync(configPath)) {
    console.log("✓ project-config/qa.config.json already exists\n");
    rl.close();
    return;
  }

  const appName = await question("Application name (e.g., OrangeHRM): ");
  const appUrl = await question("Application URL (e.g., https://app.com/login): ");
  const username = await question("Username environment variable [QA_USERNAME]: ") || "QA_USERNAME";
  const password = await question("Password environment variable [QA_PASSWORD]: ") || "QA_PASSWORD";
  const maxPages = await question("Max pages to discover [25]: ") || "25";
  const parallel = await question("Parallel workers [4]: ") || "4";

  const config = {
    application: {
      name: appName,
      url: appUrl,
      locale: "en-US",
    },
    authentication: {
      usernameEnv: username,
      passwordEnv: password,
      strategy: "native",
    },
    discovery: {
      maxPages: parseInt(maxPages),
      probeInvalidLogin: false,
      headed: false,
    },
    execution: {
      parallel: parseInt(parallel),
      timeout: 120000,
      tags: "not @manual and not @wip",
    },
    selfHealing: {
      mode: "off",
      minConfidence: 0.72,
      provider: "",
      redactSelectors: [],
    },
    testData: {
      searchKeywords: [],
      recordIds: [],
    },
    reporting: {
      saveLocally: true,
      slackWebhook: null,
      emailRecipients: [],
    },
  };

  writeFileSync(configPath, JSON.stringify(config, null, 2) + "\n");
  console.log(`\n✓ Created ${configPath}`);
  console.log(`\nNext steps:`);
  console.log(`1. Set environment variables:`);
  console.log(`   export ${username}=<username>`);
  console.log(`   export ${password}=<password>`);
  console.log(`\n2. Run discovery:`);
  console.log(`   npm run discover -- --url "${appUrl}" --run-id my-app`);
  console.log(`\n3. Run tests:`);
  console.log(`   npm run pipeline -- --url "${appUrl}" --discovery workflow-discovery-runs/my-app/discovery.json --features feature_specs/my-app --generate --run\n`);

  rl.close();
}

main();
