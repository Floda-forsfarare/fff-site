/**
 * Checks the prerendered HTML that `next build` writes, i.e. what visitors are actually served.
 * Run `npm run build` first. Node runs this file directly (type stripping), no extra tooling.
 *
 * The old site was compromised (spam posts and an injected footer link), so this is the guard
 * that nothing from it, and nothing like it, ships: no foreign scripts, frames or forms, and
 * every outbound link goes to a host we chose.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import nextEnv from "@next/env";

import { signupFrom } from "../lib/member-api.ts";
import { qrPath } from "../lib/qr.ts";
import { reportsFromEnv } from "../lib/reports-api.ts";

const APP = path.join(import.meta.dirname, "..", ".next", "server", "app");
/** What Cloudflare serves: the static export, and the headers file written beside it. */
const OUT = path.join(import.meta.dirname, "..", "out");

/** The old WordPress URLs. Each must still exist, which is why the site needs no redirects. */
const OLD_URLS: Record<string, string> = {
  "/": "index.html",
  "/tavlingar/": "tavlingar.html",
  "/foreningen/": "foreningen.html",
  "/foreningen/klubbinfo/": "foreningen/klubbinfo.html",
  "/foreningen/bli-medlem-i-floda-forsfarare/": "foreningen/bli-medlem-i-floda-forsfarare.html",
  "/foreningen/hyr-kanot-och-kajak/": "foreningen/hyr-kanot-och-kajak.html",
  "/foreningen/boka-boende-i-klubbhus-eller-talt/": "foreningen/boka-boende-i-klubbhus-eller-talt.html",
  "/medlemsbrev/": "medlemsbrev.html",
  "/kalender-floda-ff/": "kalender-floda-ff.html",
  "/arkiv/": "arkiv.html",
};

const ALLOWED_HOSTS = new Set([
  "calendar.google.com", // the club calendar, linked rather than embedded
  "www.facebook.com",
  "kajaktiv.se",
  "www.visitdalarna.se",
  "www.lansforsakringar.se", // LF Dalarnas; www.dalarnas.se redirects there
  "www.leksandssparbank.se",
  "www.imy.se", // where the privacy page sends a complaint
  // Never the gym's booking calendar: its address is for members only, in the mail after a signup with gym (Erik, 2026-12-19).
]);

/**
 * The way to sign up the build was given, read as the build reads it: the variables set, then the
 * .env files `next build` loads (.env.local among them, .env.example), with Next's own loader. In
 * CI the deploy job gives the build and its test the same variables. In Mina föreningar, the
 * membership page links there.
 */
nextEnv.loadEnvConfig(path.join(import.meta.dirname, ".."), false, { info: () => {}, error: console.error });
const SIGNUP = signupFrom(
  {
    signup: process.env["NEXT_PUBLIC_SIGNUP"],
    memberApi: process.env["NEXT_PUBLIC_MEMBER_API"],
    minaForeningar: process.env["NEXT_PUBLIC_MINA_FORENINGAR_URL"],
  },
  true,
);
if (SIGNUP.mode === "mina-foreningar") ALLOWED_HOSTS.add(new URL(SIGNUP.url).hostname);
/** How the page for fault reports takes them, read the same way (lib/reports-api.ts, reportsFrom). */
const REPORTS = reportsFromEnv(process.env);
const CLUBHOUSE_PAGE = "klubbhuset.html";
const REPORT_PAGE = "klubbhuset/felanmalan.html";
const SIGN_PAGE = "klubbhuset/felanmalan/skylt.html";
/** Where the printed QR codes on the clubhouse's walls lead: written here, so it cannot move unnoticed. */
const REPORT_URL = "https://www.flodaforsfarare.se/klubbhuset/felanmalan/";

/** Traces of the hack, of WordPress, and of the membership form the wizard replaced. */
const FORBIDDEN = ["annapurna", "casino", "kasino", "wp-content", "wp-json", "docs.google.com/forms"];

function builtPages(): { file: string; html: string }[] {
  assert.ok(existsSync(APP), `no build output at ${APP}: run \`npm run build\` first`);
  return readdirSync(APP, { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith(".html"))
    .map((file) => ({ file, html: readFileSync(path.join(APP, file), "utf8") }));
}

const pages = builtPages();

/**
 * SVG logos are served from our own origin as they are (Next does not optimize SVG), so a script
 * inside one would run as this site. Each is rebuilt from this whitelist before it is added.
 */
const IMAGES = path.join(import.meta.dirname, "..", "images");
const SVG_ELEMENTS = new Set([
  "svg", "g", "defs", "path", "rect", "circle", "ellipse", "polygon", "polyline", "line",
  "linearGradient", "radialGradient", "stop", "clipPath",
]);

for (const file of readdirSync(IMAGES).filter((name) => name.endsWith(".svg"))) {
  test(`images/${file}: only shapes, fills and gradients`, () => {
    const svg = readFileSync(path.join(IMAGES, file), "utf8");
    for (const [, tag] of svg.matchAll(/<([A-Za-z][\w:.-]*)/g)) {
      assert.ok(SVG_ELEMENTS.has(tag ?? ""), `${file} contains <${tag}>`);
    }
    assert.ok(!/<[!?]/.test(svg), `${file} has a declaration, comment or processing instruction`);
    assert.ok(!/\son[a-z]+\s*=/i.test(svg), `${file} has an event handler attribute`);
    assert.ok(!/\sstyle\s*=/i.test(svg), `${file} has a style attribute`);
    for (const [, ref] of svg.matchAll(/href\s*=\s*["']([^"']*)/gi)) {
      assert.match(ref ?? "", /^#[\w-]+$/, `${file} links outside itself: ${ref}`);
    }
    for (const [, ref] of svg.matchAll(/url\(([^)]*)\)/gi)) {
      assert.match(ref ?? "", /^#[\w-]+$/, `${file} references outside itself: ${ref}`);
    }
  });
}

test("every old WordPress URL is still a page", () => {
  const files = new Set(pages.map((p) => p.file));
  for (const [url, file] of Object.entries(OLD_URLS)) {
    assert.ok(files.has(file), `${url} has no prerendered page (${file})`);
  }
});

test("the privacy page the membership form links to exists, and every page links to it", () => {
  // The form links to its own build's /integritet/ (components/member-form.tsx).
  const privacy = pages.find((p) => p.file === "integritet.html");
  assert.ok(privacy, "no prerendered integritet.html: the form's privacy link would be a 404");
  for (const needle of ["882601-1572", "mailto:info@flodaforsfarare.se", "https://www.imy.se/"]) {
    assert.ok(privacy.html.includes(needle), `the privacy page lacks ${needle}`);
  }
  // The infrastructure is described by what it does, its vendors named on request (DECISIONS.md, 2026-12-01).
  // Only the text a reader sees: the layout's <main> with every tag, and so every attribute, taken
  // out. The rest of the file holds a random build id and base64 placeholders a name could turn up in.
  const start = privacy.html.indexOf("<main");
  const end = privacy.html.indexOf("</main>");
  assert.ok(start >= 0 && end > start, "no <main> on the privacy page");
  const text = privacy.html.slice(start, end).replace(/<[^>]*>/g, " ");
  assert.doesNotMatch(text, /\b(cloudflare|neon|resend|grafana|google)\b/i, "the privacy page names an infrastructure vendor");
  for (const file of Object.values(OLD_URLS)) {
    const page = pages.find((p) => p.file === file);
    assert.ok(page?.html.includes('href="/integritet/"'), `${file} has no link to the privacy page`);
  }
});

test("every content page leads to the top of the membership page", () => {
  for (const file of Object.values(OLD_URLS)) {
    const page = pages.find((p) => p.file === file);
    assert.ok(page?.html.includes('href="/foreningen/bli-medlem-i-floda-forsfarare/"'), `${file} lacks the join link`);
    // Straight to the form, a visitor would miss the text above it.
    assert.ok(!page?.html.includes("#anmalan"), `${file} links into the form`);
  }
});

/**
 * Forms: Next's own error page reloads itself through a same-origin form, and the membership page
 * has the signup form. Nothing else has one.
 */
const NEXT_OWN_FORM = "_global-error.html";
const SIGNUP_PAGE = "foreningen/bli-medlem-i-floda-forsfarare.html";

test("the membership page keeps a way in without script, and no form there posts elsewhere", () => {
  const html = pages.find((p) => p.file === SIGNUP_PAGE)?.html ?? "";
  // The form itself is drawn in the browser once the offer is fetched; until then, and without
  // an API configured, the page says how to reach the club. The club's own API is the only way
  // to sign up: nothing on the site may lead to the system it replaced.
  // Inside the signup note itself: the footer of every page has the same address. Signing up in
  // Mina föreningar, the page has no form and no note (the next test).
  if (SIGNUP.mode !== "mina-foreningar") {
    assert.match(html, /<p class="signup__note"[^>]*>(?:(?!<\/p>)[\s\S])*href="mailto:info@flodaforsfarare\.se"/, "no way to reach the club where the form would be");
  }
  for (const page of pages) assert.ok(!page.html.includes("open-labs"), `${page.file} still points to the system it replaced`);
  for (const [form] of html.matchAll(/<form\b[^>]*>/gi)) {
    // Sent by script to the API. A native submit must never be a GET, which would put names and
    // e-mail addresses in a URL, and never leave this page.
    assert.match(form, /\bmethod="post"/i);
    assert.doesNotMatch(form, /\baction=/i);
  }
});

test("the membership page shows the way to sign up the build was given, and no other", () => {
  const html = pages.find((p) => p.file === SIGNUP_PAGE)?.html ?? "";
  const buttons = [...html.matchAll(/<a\b(?=[^>]*\bclass="button signup__elsewhere")[^>]*\bhref="([^"]*)"/g)].map(([, href]) => (href ?? "").replaceAll("&amp;", "&"));
  // What membership and the gym cost, as fff-api's src/club.ts has them: said on the page itself
  // whenever the club's own form is not there to say it.
  const fees = ["450 kr", "300 kr", "600 kr", "800 kr", "400 kr"];
  const opensSoon = /<p class="signup__note"[^>]*>Anmälan inför \d{4} öppnar snart\./;
  switch (SIGNUP.mode) {
    case "closed":
      assert.match(html, opensSoon, "closed, the page does not say signup opens soon");
      for (const fee of fees) assert.ok(html.includes(fee), `closed, the membership page does not say ${fee}`);
      assert.deepEqual(buttons, [], "closed, a button to Mina föreningar");
      break;
    case "mina-foreningar":
      assert.deepEqual(buttons, [SIGNUP.url], "no button to the address the build was given");
      for (const fee of fees) assert.ok(html.includes(fee), `the membership page does not say ${fee}`);
      assert.ok(html.includes("400 kr för juniorer och pensionärer, för hela 2027."), "not Mina föreningar's gym price for pensioners");
      assert.ok(!html.includes("signup__note"), "a note beside the way to Mina föreningar");
      break;
    case "manual":
    case "card":
      // The form is drawn in the browser; built, the page holds the note it shows while loading.
      assert.ok(html.includes("Hämtar föreningens medlemskap"), "no form on its way");
      assert.doesNotMatch(html, opensSoon, "the form's page says signup opens soon");
      assert.deepEqual(buttons, [], "a button to Mina föreningar beside the club's own form");
      break;
  }
});

test("the privacy page describes the way to sign up the build was given, and no other", () => {
  const html = pages.find((p) => p.file === "integritet.html")?.html ?? "";
  const inMina = ["RB Ferguson AB", "Stripe, som sköter betalningen", "Personnumret raderas automatiskt"];
  const ownForm = ["Bankerna, när du betalar", "högst tre månader", "för att hitta dubbletter"];
  const [said, unsaid] = SIGNUP.mode === "mina-foreningar" ? [inMina, ownForm] : [ownForm, inMina];
  for (const text of said) assert.ok(html.includes(text), `does not say "${text}"`);
  for (const text of unsaid) assert.ok(!html.includes(text), `says "${text}"`);
  if (SIGNUP.mode === "mina-foreningar") {
    assert.ok(html.includes(`href="${SIGNUP.url.replace(/\/$/, "")}/integritet"`), "no link to Mina föreningar's own privacy page");
  }
});

for (const { file, html } of pages) {
  test(`${file}: no frames, objects, forms or foreign scripts`, () => {
    // Only the club's own form is one: closed, or in Mina föreningar, the membership page has none.
    const formAllowed = file === NEXT_OWN_FORM || (file === SIGNUP_PAGE && (SIGNUP.mode === "manual" || SIGNUP.mode === "card"));
    const tags = ["<iframe", "<frame", "<object", "<embed", "<base", ...(formAllowed ? [] : ["<form"])];
    for (const tag of tags) {
      assert.ok(!html.toLowerCase().includes(tag), `${file} contains ${tag}`);
    }
    for (const [, src] of html.matchAll(/<script\b[^>]*\bsrc="([^"]*)"/gi)) {
      assert.match(src ?? "", /^\/_next\/static\//, `${file} loads a script from ${src}`);
    }
  });

  test(`${file}: every URL is relative, mail, phone or an allowed host`, () => {
    for (const [, url] of html.matchAll(/\b(?:href|src|action|formaction|poster|data)="([^"]*)"/gi)) {
      const value = (url ?? "").replaceAll("&amp;", "&").trim();
      assert.ok(!/^(javascript|data|vbscript):/i.test(value), `${file} has a ${value.split(":")[0]}: URL`);
      if (/^(https?:)?\/\//i.test(value)) {
        const host = new URL(value, "https://placeholder.invalid").hostname;
        assert.ok(ALLOWED_HOSTS.has(host), `${file} links to ${host}, which is not on the allowlist`);
      }
    }
  });

  test(`${file}: no trace of the old site`, () => {
    const lower = html.toLowerCase();
    for (const needle of FORBIDDEN) {
      assert.ok(!lower.includes(needle), `${file} contains "${needle}"`);
    }
  });
}

// ---------- Lissfors, then and now, on the club's page ----------

test("the club's page opens on the photo of Lissfors today and tells its history", () => {
  const club = pages.find((p) => p.file === "foreningen.html")?.html ?? "";
  assert.ok(club.includes("lissfors-idag-bred"), "the club's page does not open on the photo of Lissfors");
  assert.ok(!club.includes("art-world"), "the club's page still opens on the watercolor");
  for (const fact of ["sedan 1850-talet", "År 1900 byggdes stenvalvsbron till Hagön", "nationell arena för forspaddling", "Kulturmiljöer i Gagnefs kommun", "lissfors-forr-flygbild"]) {
    assert.ok(club.includes(fact), `the club's page does not have: ${fact}`);
  }
  assert.ok(!pages.some((p) => p.file === "foreningen/lissfors.html"), "the history is on the club's page, not a page of its own");
});

test("the start page keeps its watercolor and its route", () => {
  const start = pages.find((p) => p.file === "index.html")?.html ?? "";
  assert.ok(start.includes("art-hero"), "the start page lost its watercolor");
  assert.ok(!start.includes("lissfors-idag"), "the photo of Lissfors is on the start page");
});

// ---------- What Cloudflare serves ----------

test("the export has every old URL as a folder page, a 404 page, and the security headers", () => {
  for (const url of Object.keys(OLD_URLS)) {
    assert.ok(existsSync(path.join(OUT, url, "index.html")), `out${url}index.html is missing: ${url} would not be served`);
  }
  assert.ok(existsSync(path.join(OUT, "404.html")), "no out/404.html for paths that are not pages");
  const headers = readFileSync(path.join(OUT, "_headers"), "utf8");
  assert.match(headers, /^\/\*\n/, "the headers apply to every path");
  for (const header of ["X-Frame-Options: DENY", "X-Content-Type-Options: nosniff", "Referrer-Policy: strict-origin-when-cross-origin", "frame-ancestors 'none'", "object-src 'none'", "connect-src 'self'"]) {
    assert.ok(headers.includes(header), `out/_headers lacks ${header}`);
  }
  // A frame only for the report form's robot check, and only while the form takes reports.
  if (REPORTS.mode === "open") {
    assert.ok(headers.includes("frame-src https://challenges.cloudflare.com;"), "the robot check's frame is not allowed");
    assert.match(headers, new RegExp(`connect-src 'self'[^;\n]* ${REPORTS.api.replaceAll(".", "\\.")}(;| |\n)`), "the page for fault reports may not reach the API");
  } else {
    assert.ok(headers.includes("frame-src 'none'"), "a frame is allowed with no robot check on the site");
  }
  for (const dir of [["klubbhuset"], ["klubbhuset", "felanmalan"], ["klubbhuset", "felanmalan", "skylt"]]) {
    assert.ok(existsSync(path.join(OUT, ...dir, "index.html")), `/${dir.join("/")}/ is not served`);
  }
  assert.match(headers, /\n\/_next\/static\/\*\n {2}Cache-Control: public, max-age=31536000, immutable\n/, "Next's hashed files are cached for a year");
});

test("the phone painting's <source> has a srcset, also in an unoptimized export", () => {
  const html = readFileSync(path.join(OUT, "index.html"), "utf8");
  const source = html.match(/<source media="\(max-width: 48rem\)"[^>]*>/)?.[0] ?? "";
  assert.match(source, /srcSet="[^"]+"|srcset="[^"]+"/i, "a <source> without srcset is skipped, so phones load the wide painting");
});

test("the DNS checklist gives the bare domain a proxied record for its Redirect Rule", () => {
  const drift = readFileSync(path.join(import.meta.dirname, "..", "docs", "drift.md"), "utf8");
  assert.match(drift, /\| `@` \| AAAA `100::`, proxied/);
});

test("the gym's new code is set only after the mail queue is emptied", () => {
  const drift = readFileSync(path.join(import.meta.dirname, "..", "docs", "drift.md"), "utf8");
  const recode = drift.indexOf("give the gym's lock a new code");
  // From step 5: the Mail checklist above has an earlier `delete from email_outbox;` of its own.
  const emptied = drift.indexOf("`delete from email_outbox;`", drift.indexOf("5. Delete the `Test` tab"));
  assert.ok(emptied > 0 && recode > emptied, "the recode comes after step 5 empties the mail queue");
  assert.ok(recode > drift.indexOf("3. Put in the live Stripe keys"));
});

// ---------- The clubhouse, its fault reports and their sign ----------

test("the clubhouse's page says how the gym works, where the booking calendar is and links the reports, and is in the menu of every page", () => {
  const clubhouse = pages.find((p) => p.file === CLUBHOUSE_PAGE)?.html ?? "";
  assert.ok(clubhouse, `no prerendered ${CLUBHOUSE_PAGE}`);
  for (const fact of ["Gymmet", "06.00–22.00", "en och en halv timme", "Barn under 12 år", "Länken till den står i mejlet du får efter anmälan med gym", 'href="/klubbhuset/felanmalan/"']) {
    assert.ok(clubhouse.includes(fact), `the clubhouse's page does not have: ${fact}`);
  }
  for (const file of Object.values(OLD_URLS)) {
    const html = pages.find((p) => p.file === file)?.html ?? "";
    assert.ok(html.includes('href="/klubbhuset/">Klubbhus</a>'), `${file} has no "Klubbhus" in its menu`);
    // Eight items, as on one line: "Klubbhus" took the place of "Boende" (Erik, 2026-12-19).
    for (const gone of [">Gym</a>", ">Boende</a>"]) assert.ok(!html.includes(gone), `${file} still has ${gone} in its menu`);
  }
  assert.ok(!pages.some((p) => p.file === "foreningen/gymmet.html"), "the gym is on the clubhouse's page, not a page of its own");
  const thanks = pages.find((p) => p.file === "foreningen/bli-medlem-i-floda-forsfarare/klart.html")?.html ?? "";
  assert.ok(thanks.includes("länken till gymmets bokningskalender står i kvittot"), "the thanks page does not say where the booking calendar is");
  assert.ok(thanks.includes('href="/klubbhuset/"'), "the thanks page does not link the clubhouse's page");
});

test("the page for fault reports has the form first, takes reports the way the build was given, and has a way in without script", () => {
  const page = pages.find((p) => p.file === REPORT_PAGE)?.html ?? "";
  assert.ok(page, `no prerendered ${REPORT_PAGE}`);
  const form = page.indexOf("Gör en felanmälan");
  assert.ok(form > 0 && form < page.indexOf("Noterade felanmälningar"), "the form is not before the list");
  assert.ok(!page.includes("Kända fel"), "a report is not always a fault (Erik, 2026-12-18)");
  // The list and the form are drawn in the browser; built, the page holds the notes they show first.
  if (REPORTS.mode === "closed") {
    assert.match(page, /<p class="signup__note"[^>]*>Felanmälan på sidan öppnar snart\.(?:(?!<\/p>)[\s\S])*href="mailto:info@flodaforsfarare\.se"/, "closed, the page does not say where to report instead");
    assert.ok(!page.includes("Hämtar noterade felanmälningar"), "closed, the page fetches a list");
  } else {
    assert.ok(page.includes("Hämtar noterade felanmälningar"), "no list on its way");
    assert.match(page, /<p class="signup__note"[^>]*>Formuläret för felanmälan visas här\.(?:(?!<\/p>)[\s\S])*href="mailto:info@flodaforsfarare\.se"/, "no way to report without script");
  }
  // The robot check's script is added by the form in the browser, from Cloudflare, never by the build.
  for (const { file, html } of pages) assert.ok(!html.includes("challenges.cloudflare.com/turnstile"), `the build put Turnstile's script in ${file}`);
});

test("the sign's QR code leads to the page for fault reports, with the address written out, and the sign is in no menu", () => {
  const sign = pages.find((p) => p.file === SIGN_PAGE)?.html ?? "";
  assert.ok(sign, `no prerendered ${SIGN_PAGE}`);
  assert.ok(sign.includes(`d="${qrPath(REPORT_URL).d}"`), `the sign's QR code is not one for ${REPORT_URL}`);
  for (const text of ["Något trasigt eller som behöver ses över?", "Skanna och anmäl", "www.flodaforsfarare.se/klubbhuset/felanmalan<"]) {
    assert.ok(sign.includes(text), `the sign does not say: ${text}`);
  }
  assert.ok(pages.some((p) => p.file === REPORT_PAGE), "the QR code leads to a page that is not there");
  for (const { file, html } of pages) assert.ok(!html.includes('href="/klubbhuset/felanmalan/skylt/"'), `${file} links to the sign`);
});
