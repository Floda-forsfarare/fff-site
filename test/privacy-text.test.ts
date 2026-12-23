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

test("runbook clears the sheet and info@ monthly, so the one-year promise holds", () => {
  const drift = readFileSync(path.join(import.meta.dirname, "..", "docs", "drift.md"), "utf8");
  assert.match(drift, /- Every month: clear "Namn" and "E-post" in rows more than 11 months old, and delete the report\n  mails in info@ that are more than 11 months old\./);
  assert.ok(!drift.includes("Every January: clear"));
});

test("privacy page says the robot check runs for every visitor of the page for fault reports, not only for a report", () => {
  assert.ok(site.includes("Robotspärren körs i webbläsaren när du öppnar sidan för felanmälan, även om du inte gör någon felanmälan"));
  assert.ok(!site.includes('p("Webbplatsen använder inga kakor och ingen besöksstatistik.")'), "the cookie line must leave room for the robot check");
});

test("privacy page does not say the robot check data is used only for the check, and names its provider as own controller", () => {
  assert.ok(!site.includes("bara för den kontrollen"));
  assert.ok(!site.includes("och bara för den."));
  assert.ok(site.includes("om webbläsaren. Det grundar sig på föreningens berättigade intresse. Robotspärrens leverantör använder uppgifterna för kontrollen, och också för att förbättra sin robotspärr, då som egen personuppgiftsansvarig."), "the club's basis comes before the provider's own use, not after it");
  assert.ok(site.includes("leverantören av robotspärren, som också är personuppgiftsansvarig"));
});

test("privacy page speaks of the clubhouse's fault reports, not the gym's, and of no day found", () => {
  assert.ok(!/gymsidan|felanmälan av gymmet|när det upptäcktes/.test(site));
  assert.ok(site.includes("Ta hand om klubbhuset: laga och se över det som anmäls"));
  assert.ok(site.includes("Om du inte väljer bort det i formuläret visas vad som behöver åtgärdas"), "what the page lists is the reporter's choice");
});

test("the membership form links to the privacy page of its own build, not the one the API names", () => {
  // The API always names www, whose page may describe another way to sign up than this form's.
  const form = readFileSync(path.join(import.meta.dirname, "..", "components", "member-form.tsx"), "utf8");
  assert.match(form, /<a href="\/integritet\/"[^>]*>\s*Så hanteras dina personuppgifter/);
});
