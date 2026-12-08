// The subset of the vitest API our tests use, on top of node:test + node:assert.
import { describe, it } from "node:test";
import assert from "node:assert/strict";

const ANY = Symbol("arrayContaining");
const matches = (actual, expected) => {
  if (expected && expected[ANY]) return Array.isArray(actual) && expected[ANY].every((e) => actual.some((a) => matches(a, e)));
  try { assert.deepStrictEqual(actual, expected); return true; } catch { return false; }
};

function build(actual, negate) {
  const check = (pass, msg) => assert.ok(negate ? !pass : pass, (negate ? "NOT: " : "") + msg);
  const m = {
    toBe: (e) => check(Object.is(actual, e), `expected ${JSON.stringify(actual)} to be ${JSON.stringify(e)}`),
    toEqual: (e) => check(matches(actual, e), `expected ${JSON.stringify(actual)} to equal ${JSON.stringify(e)}`),
    toContain: (e) => check(actual?.includes?.(e), `expected ${JSON.stringify(actual)?.slice(0, 200)} to contain ${JSON.stringify(e)}`),
    toMatch: (re) => check(typeof actual === "string" && (re instanceof RegExp ? re.test(actual) : actual.includes(re)), `expected ${JSON.stringify(actual)} to match ${re}`),
    toBeNull: () => check(actual === null, `expected ${JSON.stringify(actual)} to be null`),
    toBeLessThanOrEqual: (n) => check(actual <= n, `expected ${actual} <= ${n}`),
    toBeGreaterThan: (n) => check(actual > n, `expected ${actual} > ${n}`),
    toThrow: () => {
      let threw = false;
      try { actual(); } catch { threw = true; }
      check(threw, "expected function to throw");
    },
  };
  return m;
}

export function expect(actual) {
  const m = build(actual, false);
  m.not = build(actual, true);
  return m;
}
expect.arrayContaining = (arr) => ({ [ANY]: arr });

export { describe, it };
