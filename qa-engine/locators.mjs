/**
 * Shared business-name locator strategies.
 * Discovery verifies elements with the same strategies that Gherkin steps use at run time,
 * so a step generated from discovery resolves the same control during execution.
 */

export function xpathLiteral(value) {
  if (!value.includes('"')) return `"${value}"`;
  if (!value.includes("'")) return `'${value}'`;
  return `concat("${value.replace(/"/g, '", \'"\', "')}")`;
}

/** Collapse whitespace so collected names match Playwright's normalized text matching. */
export function normalizeName(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

export async function firstVisible(candidates) {
  for (const candidate of candidates) {
    const count = await candidate.count().catch(() => 0);
    for (let index = 0; index < count; index += 1) {
      const item = candidate.nth(index);
      if (await item.isVisible().catch(() => false)) return item;
    }
  }
  return null;
}

export async function visibleCount(locator) {
  const count = await locator.count().catch(() => 0);
  let visible = 0;
  for (let index = 0; index < count; index += 1) {
    if (await locator.nth(index).isVisible().catch(() => false)) visible += 1;
  }
  return visible;
}

export async function waitForFirstVisible(candidatesFn, description, timeout) {
  const deadline = Date.now() + timeout;
  do {
    const found = await firstVisible(candidatesFn());
    if (found) return found;
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  } while (Date.now() < deadline);
  throw new Error(`Could not find a visible ${description} within ${timeout} ms.`);
}

export function controlCandidates(page, name) {
  return [
    page.getByRole("button", { name, exact: true }),
    page.getByRole("link", { name, exact: true }),
    page.getByRole("tab", { name, exact: true }),
    page.getByRole("menuitem", { name, exact: true }),
    page.getByRole("option", { name, exact: true }),
    page.getByText(name, { exact: true }),
  ];
}

export function fieldCandidates(page, name) {
  const label = xpathLiteral(name);
  return [
    page.getByLabel(name, { exact: true }),
    page.getByPlaceholder(name, { exact: true }),
    page.getByRole("textbox", { name, exact: true }),
    page.getByRole("combobox", { name, exact: true }),
    page.locator(`xpath=//label[normalize-space()=${label}]/following::*[self::input or self::textarea or self::select][1]`),
  ];
}

export function buttonCandidates(page, name) {
  return [page.getByRole("button", { name, exact: true })];
}

export function textCandidates(page, text) {
  return [page.getByText(text, { exact: true })];
}
