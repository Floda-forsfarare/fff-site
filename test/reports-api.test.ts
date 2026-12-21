import { test } from "node:test";
import assert from "node:assert/strict";

import { qrPath } from "../lib/qr.ts";
import { DEMO_REPORTS, dayInWords, parseReports, parseSendResponse, reportForm, reportsFrom, reportsFromEnv } from "../lib/reports-api.ts";
import { securityHeaders } from "../lib/security-headers.ts";

test("the list is read as the API sends it, the board's typing cut to size, and nothing but text", () => {
  const reports = parseReports({
    reports: [
      { reference: "FEL-1A2B3C4D", what: " Lampan i gymmet ", description: "Blinkar.\nSlocknar.", reportedOn: "2026-12-16", status: "Väntar på delar" },
      { reference: "FEL-2", what: "x".repeat(500), description: "", reportedOn: null, status: "" },
      { reference: "FEL-3", what: "Kökslåda", description: "", reportedOn: "16/12", status: "Åtgärdad", fixedOn: "2026-12-05", name: "Nils", email: "nils@example.se" },
    ],
  });
  assert.deepEqual(reports[0], { reference: "FEL-1A2B3C4D", what: "Lampan i gymmet", description: "Blinkar.\nSlocknar.", reportedOn: "2026-12-16", status: "Väntar på delar" });
  assert.equal(reports[1]?.what.length, 200);
  assert.deepEqual([reports[1]?.status, reports[1]?.reportedOn], ["Ny", null], "an empty status is a new report; no day is no day");
  assert.equal(reports[2]?.reportedOn, null, "a day that is not one is dropped");
  assert.deepEqual(Object.keys(reports[2] ?? {}).sort(), ["description", "reference", "reportedOn", "status", "what"], "nothing but what the page shows is kept");
  const typedIn = { reference: "", what: "Spegeln vid entrén", description: "", reportedOn: null, status: "Ny" };
  assert.deepEqual(parseReports({ reports: [typedIn, typedIn] }), [typedIn, typedIn], "rows the board typed in have no reference and no day");
  assert.equal(parseReports({ reports: Array.from({ length: 250 }, () => ({ reference: "FEL-X", what: "", description: "", reportedOn: null, status: "Ny" })) }).length, 200);
  for (const bad of [null, [], { reports: {} }, { reports: [{ reference: 1 }] }, { reports: [null] }]) {
    assert.throws(() => parseReports(bad), JSON.stringify(bad));
  }
});

test("an answer to a report: the API's reference, its own words when it refuses, else a generic try again", () => {
  assert.deepEqual(parseSendResponse(201, { reference: "FEL-1A2B3C4D" }), { ok: true, reference: "FEL-1A2B3C4D" });
  assert.deepEqual(parseSendResponse(201, { reference: "<b>x</b>" }), { ok: false, errors: ["Försök igen om en stund."] }, "only the API's short code is shown");
  assert.deepEqual(parseSendResponse(201, { reference: "GYM-1A2B3C4D" }), { ok: false, errors: ["Försök igen om en stund."] }, "the gym's old prefix is not the API's");
  assert.deepEqual(parseSendResponse(400, { errors: ["Skriv vad som behöver åtgärdas.", 7] }), { ok: false, errors: ["Skriv vad som behöver åtgärdas."] });
  assert.deepEqual(parseSendResponse(429, { errors: ["För många försök. Vänta en minut och försök igen."] }), { ok: false, errors: ["För många försök. Vänta en minut och försök igen."] });
  assert.deepEqual(parseSendResponse(502, null), { ok: false, errors: ["Försök igen om en stund."] });
  assert.deepEqual(parseSendResponse(500, { error: "internal error" }), { ok: false, errors: ["Försök igen om en stund."] });
  const many = parseSendResponse(400, { errors: Array.from({ length: 30 }, (_, i) => `fel ${i}`) });
  assert.equal(many.ok ? 0 : many.errors.length, 12);
});

test("a day is written out in Swedish; what is not a day is shown as it is", () => {
  assert.equal(dayInWords("2026-12-16"), "16 december 2026");
  assert.equal(dayInWords("2026-02-30"), "2026-02-30");
  assert.equal(dayInWords("16/12"), "16/12");
});

test("how the page takes reports: closed by default, open only with the API and a site key, and nothing left over", () => {
  assert.deepEqual(reportsFrom({}), { mode: "closed" });
  assert.deepEqual(reportsFrom({ mode: " demo " }), { mode: "demo" });
  assert.deepEqual(reportsFrom({ mode: "open", api: "https://fff-api.example/", siteKey: "0x4AAAAAAA-test_key" }), { mode: "open", api: "https://fff-api.example", siteKey: "0x4AAAAAAA-test_key" });
  assert.deepEqual(
    reportsFromEnv({ NEXT_PUBLIC_REPORTS: "open", NEXT_PUBLIC_REPORTS_API: "https://fff-api.example", NEXT_PUBLIC_TURNSTILE_SITE_KEY: "0x4AAAAAAA" }),
    { mode: "open", api: "https://fff-api.example", siteKey: "0x4AAAAAAA" },
    "read from the build's variables by these names",
  );
  const refused: [Parameters<typeof reportsFrom>[0], RegExp][] = [
    [{ mode: "open" }, /needs NEXT_PUBLIC_REPORTS_API and NEXT_PUBLIC_TURNSTILE_SITE_KEY/],
    [{ mode: "open", api: "https://fff-api.example" }, /needs/],
    [{ mode: "open", api: "http://fff-api.example", siteKey: "0x4AAAAAAA" }, /^Error: NEXT_PUBLIC_REPORTS_API must be https/],
    [{ mode: "open", api: "https://fff-api.example/api", siteKey: "0x4AAAAAAA" }, /^Error: NEXT_PUBLIC_REPORTS_API must be an origin, without a path/],
    [{ mode: "open", api: "https://fff-api.example", siteKey: "0x4<script>" }, /does not look like a site key/],
    [{ mode: "closed", api: "https://fff-api.example" }, /unset them/],
    [{ mode: "demo", siteKey: "0x4AAAAAAA" }, /unset them/],
    [{ mode: "on" }, /must be "closed", "demo", "open"/],
  ];
  for (const [env, error] of refused) assert.throws(() => reportsFrom(env), error, JSON.stringify(env));
});

test("a frame and a connection for the robot check and the API only while the page takes reports", () => {
  const csp = (headers: ReturnType<typeof securityHeaders>): string => headers.find((h) => h.key === "Content-Security-Policy")?.value ?? "";
  assert.match(csp(securityHeaders(undefined)), /frame-src 'none'; .*connect-src 'self'$/);
  assert.match(csp(securityHeaders(undefined, { mode: "demo" })), /frame-src 'none'; .*connect-src 'self'$/);
  const open = csp(securityHeaders(undefined, { mode: "open", api: "https://fff-api.example", siteKey: "0x4AAAAAAA" }));
  assert.match(open, /frame-src https:\/\/challenges\.cloudflare\.com; /);
  assert.match(open, /connect-src 'self' https:\/\/fff-api\.example$/);
  // The signup form and the reports on the same API: one origin, listed once.
  assert.match(csp(securityHeaders("https://fff-api.example", { mode: "open", api: "https://fff-api.example", siteKey: "0x4AAAAAAA" })), /connect-src 'self' https:\/\/fff-api\.example$/);
  assert.match(csp(securityHeaders("https://member.example", { mode: "open", api: "https://fff-api.example", siteKey: "0x4AAAAAAA" })), /connect-src 'self' https:\/\/member\.example https:\/\/fff-api\.example$/);
  assert.doesNotMatch(open, /script-src/, "no script-src: Next's inline bootstrap would need a nonce");
});

test("the form sends the reporter's choice in the word the API reads: no keeps the report off the page", () => {
  const report = { what: " Lampan ", description: "", name: " Nils ", email: "", listed: true };
  assert.deepEqual(Object.fromEntries(reportForm(report, "token-1")), { what: "Lampan", description: "", name: "Nils", email: "", listed: "yes", "cf-turnstile-response": "token-1" });
  assert.deepEqual(Object.fromEntries(reportForm({ ...report, listed: false }, null)), { what: "Lampan", description: "", name: "Nils", email: "", listed: "no" });
});

test("the demo's examples look like what the API sends", () => {
  for (const report of DEMO_REPORTS) assert.deepEqual(parseReports({ reports: [report] }), [report]);
});

test("the QR code is the URL's: a square path in a white border, the same every build", () => {
  const url = "https://www.flodaforsfarare.se/klubbhuset/felanmalan/";
  const qr = qrPath(url);
  // Version 4 at level M: 33 modules, and 4 of white border on each side.
  assert.equal(qr.size, 33 + 8);
  assert.match(qr.d, /^(M\d+ \d+h1v1h-1z)+$/);
  assert.ok(qr.d.startsWith("M4 4h1v1h-1z"), "the finder pattern's corner is the first dark module, inside the border");
  assert.equal(qrPath(url).d, qr.d);
  assert.notEqual(qrPath("https://www.flodaforsfarare.se/klubbhuset/").d, qr.d, "another address, another code");
});
