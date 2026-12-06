import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const site = readFileSync(path.join(import.meta.dirname, "..", "content", "site.ts"), "utf8");

test("privacy page does not claim the personnummer is used for nothing else", () => {
  // The code derives age from it (price band, guardian) and checks duplicates.
  assert.ok(!site.includes("vi använder det inte till något annat"));
  assert.ok(site.includes("räkna ut din ålder, som avgör avgiften och om en målsman behövs"));
});
