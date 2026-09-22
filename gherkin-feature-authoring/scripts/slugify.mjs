/**
 * Deterministic slug helpers for feature authoring.
 */

/**
 * @param {string} input
 * @param {number} [maxLen=64]
 * @returns {string}
 */
export function slugify(input, maxLen = 64) {
  if (input == null || String(input).trim() === "") {
    return "unnamed";
  }
  let s = String(input)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
  if (!s) s = "unnamed";
  if (s.length > maxLen) {
    s = s.slice(0, maxLen).replace(/-+$/, "");
  }
  return s;
}

/**
 * @param {string} url
 * @returns {string}
 */
export function appSlugFromUrl(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    const part = host.split(".")[0] || host;
    return slugify(part, 32);
  } catch {
    return slugify(url, 32);
  }
}

/**
 * @param {string} goalText
 * @param {string} goalId
 * @returns {string}
 */
export function workflowSlug(goalText, goalId) {
  const base = goalText && String(goalText).trim() ? goalText : goalId;
  return slugify(base, 48);
}
