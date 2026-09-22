/**
 * Approved Playwright locator recipe construction for workflow discovery.
 * No eval. Recipes are data + expression strings for documentation/handoff.
 */

const FORBIDDEN_PATTERNS = [
  /\.first\s*\(\s*\)/,
  /\.nth\s*\(\s*\d+\s*\)/,
  /ref:\s*["'][a-z0-9]+["']/i,
  /get_by_ref/i,
  /click\s*\(\s*\{\s*position/i,
  /force:\s*true/i,
];

const STRATEGIES = new Set([
  "role",
  "label",
  "test_id",
  "placeholder",
  "text",
  "css",
  "scoped",
]);

/**
 * Escape a string for use inside double-quoted Playwright/Python-style strings.
 * @param {string} s
 * @returns {string}
 */
export function escapeString(s) {
  if (typeof s !== "string") {
    throw new TypeError("escapeString expects a string");
  }
  return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/**
 * @param {object} recipe
 * @returns {{ recipe: object, expression: string }}
 */
export function buildLocator(recipe) {
  if (!recipe || typeof recipe !== "object") {
    throw new Error("recipe must be an object");
  }
  const strategy = recipe.strategy;
  if (!STRATEGIES.has(strategy)) {
    throw new Error(`Unknown locator strategy: ${strategy}`);
  }

  let expression;
  const base = recipe.pageVar ?? "page";

  switch (strategy) {
    case "role": {
      const role = recipe.role;
      const name = recipe.name;
      if (!role) throw new Error("role strategy requires role");
      if (name != null && name !== "") {
        expression = `${base}.get_by_role("${escapeString(role)}", name="${escapeString(String(name))}")`;
      } else {
        expression = `${base}.get_by_role("${escapeString(role)}")`;
      }
      break;
    }
    case "label":
      if (!recipe.text) throw new Error("label strategy requires text");
      expression = `${base}.get_by_label("${escapeString(String(recipe.text))}")`;
      break;
    case "test_id":
      if (!recipe.id) throw new Error("test_id strategy requires id");
      expression = `${base}.get_by_test_id("${escapeString(String(recipe.id))}")`;
      break;
    case "placeholder":
      if (!recipe.text) throw new Error("placeholder strategy requires text");
      expression = `${base}.get_by_placeholder("${escapeString(String(recipe.text))}")`;
      break;
    case "text": {
      const exact = recipe.exact === true;
      expression = `${base}.get_by_text("${escapeString(String(recipe.text))}"${exact ? ", exact=True" : ""})`;
      break;
    }
    case "css":
      if (!recipe.selector) throw new Error("css strategy requires selector");
      expression = `${base}.locator("${escapeString(String(recipe.selector))}")`;
      break;
    case "scoped": {
      if (!recipe.scopeExpression || !recipe.innerRecipe) {
        throw new Error("scoped strategy requires scopeExpression and innerRecipe");
      }
      const inner = buildLocator(recipe.innerRecipe);
      expression = `${recipe.scopeExpression}.${inner.expression.replace(/^page\./, "")}`;
      break;
    }
    default:
      throw new Error(`Unhandled strategy: ${strategy}`);
  }

  validateExpression(expression);
  return { recipe: { ...recipe, strategy }, expression };
}

/**
 * @param {string} expression
 * @param {{ allowFirst?: boolean, uniquenessProof?: string }} [opts]
 */
export function validateExpression(expression, opts = {}) {
  if (typeof expression !== "string" || !expression.trim()) {
    throw new Error("expression must be a non-empty string");
  }
  for (const re of FORBIDDEN_PATTERNS) {
    if (re.test(expression)) {
      if (re.source.includes("first") && opts.allowFirst && opts.uniquenessProof) {
        continue;
      }
      throw new Error(`Forbidden locator pattern in expression: ${re}`);
    }
  }
  return true;
}

/**
 * @param {string} expression
 * @returns {boolean}
 */
export function isApprovedExpression(expression) {
  try {
    validateExpression(expression);
    return true;
  } catch {
    return false;
  }
}
