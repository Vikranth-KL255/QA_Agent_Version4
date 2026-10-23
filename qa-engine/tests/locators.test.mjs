import { test } from "node:test";
import assert from "node:assert/strict";
import { waitForFirstVisibleWithFallback } from "../locators.mjs";

function candidate(visibleItems) {
  return {
    count: async () => visibleItems.length,
    nth: (index) => ({ isVisible: async () => visibleItems[index] }),
  };
}

test("fallback resolution selects and records one unique alternate locator", async () => {
  const events = [];
  const primary = candidate([]);
  const fallbackItem = { isVisible: async () => true };
  const fallback = {
    count: async () => 1,
    nth: () => fallbackItem,
  };

  const found = await waitForFirstVisibleWithFallback(
    () => [primary, fallback],
    'field "Email"',
    0,
    {
      strategyNames: ["accessible label", "placeholder"],
      onHeal: (event) => events.push(event),
    }
  );

  assert.equal(found, fallbackItem);
  assert.deepEqual(events, [{
    description: 'field "Email"',
    strategy: "placeholder",
    primaryStrategy: "accessible label",
    fallbackIndex: 1,
    candidateCount: 2,
  }]);
});

test("fallback resolution refuses multiple visible matches for a strategy", async () => {
  await assert.rejects(
    waitForFirstVisibleWithFallback(
      () => [candidate([true, true]), candidate([true])],
      'control "Save"',
      0,
      { strategyNames: ["button role", "exact text"] }
    ),
    /Found 2 visible matches.*refusing an ambiguous locator/
  );
});

test("fallback resolution reports missing elements after the timeout", async () => {
  await assert.rejects(
    waitForFirstVisibleWithFallback(() => [candidate([])], 'field "Email"', 0),
    /Could not find a visible field "Email" within 0 ms/
  );
});

test("fallback resolution propagates locator errors instead of treating them as misses", async () => {
  const countError = new Error("Browser context is closed");
  await assert.rejects(
    waitForFirstVisibleWithFallback(
      () => [{ count: async () => { throw countError; } }],
      'field "Email"',
      0
    ),
    (error) => error === countError
  );

  const visibilityError = new Error("Page has been closed");
  await assert.rejects(
    waitForFirstVisibleWithFallback(
      () => [{
        count: async () => 1,
        nth: () => ({ isVisible: async () => { throw visibilityError; } }),
      }],
      'field "Email"',
      0
    ),
    (error) => error === visibilityError
  );
});
