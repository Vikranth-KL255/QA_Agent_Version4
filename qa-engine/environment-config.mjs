import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_CONFIG_PATH = resolve(projectRoot, "project-config", "environments.json");
const SUPPORTED_ENVIRONMENTS = ["qa", "staging", "production"];
const ENVIRONMENT_VARIABLE_PATTERN = /^[A-Z_][A-Z0-9_]*$/;

export const DEFAULT_ENVIRONMENT = "qa";
export const ENVIRONMENT_CONFIG_EXAMPLE_PATH = resolve(
  projectRoot,
  "project-config",
  "environments.example.json",
);

function validateBaseUrl(baseUrl, environmentName) {
  if (typeof baseUrl !== "string" || !baseUrl.trim()) {
    throw new Error(`Environment "${environmentName}" must define a non-empty baseUrl.`);
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(baseUrl);
  } catch {
    throw new Error(`Environment "${environmentName}" must define a valid HTTP or HTTPS baseUrl.`);
  }

  if (!["http:", "https:"].includes(parsedUrl.protocol) || parsedUrl.username || parsedUrl.password) {
    throw new Error(`Environment "${environmentName}" must define a valid HTTP or HTTPS baseUrl without embedded credentials.`);
  }
}

function validateCredentialReferences(credentials, environmentName) {
  if (!credentials || typeof credentials !== "object" || Array.isArray(credentials)) {
    throw new Error(`Environment "${environmentName}" must define credential environment-variable references.`);
  }

  for (const key of ["usernameEnv", "passwordEnv"]) {
    const variableName = credentials[key];
    if (typeof variableName !== "string" || !ENVIRONMENT_VARIABLE_PATTERN.test(variableName)) {
      throw new Error(`Environment "${environmentName}" credentials.${key} must be an environment variable name.`);
    }
  }
}

function validateEnvironmentEntry(name, entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw new Error(`Environment "${name}" must be an object.`);
  }
  if (entry.name !== name) {
    throw new Error(`Environment "${name}" must have a matching name field.`);
  }

  validateBaseUrl(entry.baseUrl, name);
  validateCredentialReferences(entry.credentials, name);

  if (entry.browser !== undefined) {
    if (!entry.browser || typeof entry.browser !== "object" || Array.isArray(entry.browser)) {
      throw new Error(`Environment "${name}" browser settings must be an object.`);
    }
    if (entry.browser.headless !== undefined && typeof entry.browser.headless !== "boolean") {
      throw new Error(`Environment "${name}" browser.headless must be a boolean.`);
    }
  }
}

export function validateEnvironmentName(name = DEFAULT_ENVIRONMENT) {
  if (typeof name !== "string" || !SUPPORTED_ENVIRONMENTS.includes(name)) {
    throw new Error(
      `Unknown environment. Supported environments: ${SUPPORTED_ENVIRONMENTS.join(", ")}.`,
    );
  }
  return name;
}

export function loadEnvironmentsConfig(configPath = DEFAULT_CONFIG_PATH) {
  const absolutePath = resolve(configPath);
  if (!existsSync(absolutePath)) {
    throw new Error(
      `Environment configuration was not found: ${absolutePath}. Copy project-config/environments.example.json to project-config/environments.json and set its base URLs.`,
    );
  }

  let environments;
  try {
    environments = JSON.parse(readFileSync(absolutePath, "utf8"));
  } catch (error) {
    throw new Error(`Could not read environment configuration ${absolutePath}: ${error.message}`);
  }

  if (!environments || typeof environments !== "object" || Array.isArray(environments)) {
    throw new Error("Environment configuration must be a JSON object.");
  }

  for (const name of SUPPORTED_ENVIRONMENTS) {
    if (!Object.hasOwn(environments, name)) {
      throw new Error(`Environment configuration is missing "${name}". Supported environments: ${SUPPORTED_ENVIRONMENTS.join(", ")}.`);
    }
    validateEnvironmentEntry(name, environments[name]);
  }

  return environments;
}

export function resolveEnvironment(name = DEFAULT_ENVIRONMENT, configPath = DEFAULT_CONFIG_PATH) {
  const selectedName = validateEnvironmentName(name);
  const environments = loadEnvironmentsConfig(configPath);
  return { ...environments[selectedName] };
}

export function sanitizeReportUrl(value) {
  const sanitized = new URL(value);
  sanitized.username = "";
  sanitized.password = "";
  sanitized.search = "";
  sanitized.hash = "";
  return sanitized.toString();
}

export function resolveEnvironmentCredentials(environment, environmentVariables = process.env) {
  if (!environment || typeof environment !== "object") {
    throw new Error("An environment configuration is required to resolve credentials.");
  }

  validateCredentialReferences(environment.credentials, environment.name || "selected");
  const { usernameEnv, passwordEnv } = environment.credentials;
  const username = environmentVariables[usernameEnv];
  const password = environmentVariables[passwordEnv];
  const missing = [];

  if (typeof username !== "string" || !username.trim()) missing.push(usernameEnv);
  if (typeof password !== "string" || !password.trim()) missing.push(passwordEnv);
  if (missing.length) {
    throw new Error(`Missing required credentials in environment variables: ${missing.join(", ")}.`);
  }

  return {
    username,
    password,
    usernameEnv,
    passwordEnv,
  };
}

export function getSupportedEnvironments() {
  return [...SUPPORTED_ENVIRONMENTS];
}
