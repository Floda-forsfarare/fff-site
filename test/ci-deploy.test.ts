import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ci = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");

test("the latest-commit step runs with pipefail, so a failed ls-remote fails it", () => {
  const steps = ci.match(/- name: Deploy, if this is still main's latest commit\n(?: {8}.*\n)+/g) ?? [];
  assert.equal(steps.length, 2);
  for (const step of steps) assert.match(step, /^ {8}shell: bash\b/m);
});

test("deploy concurrency groups queue every run instead of cancelling the pending newest one", () => {
  const groups = ci.match(/concurrency:\n(?: {6}.*\n)+/g) ?? [];
  assert.equal(groups.length, 2);
  for (const g of groups) assert.match(g, /^ {6}queue: max\b/m);
});
