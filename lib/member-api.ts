/**
 * The contract between this site's membership form and fff-api, the club's own backend, which
 * keeps the money, the checks and the door keys (DECISIONS.md, "The form's API moves from
 * the earlier membership app to the club's own backend").
 *
 *   GET  {origin}/api/g/{slug}/offer   what the club sells today                 -> Offer
 *   POST {origin}/api/g/{slug}/quote   the lines and total for a draft signup     -> Quote
 *   POST {origin}/api/signup           the signup itself -> { url, totalKr } (a checkout),
 *                                      { reference, totalKr, swish, bankgiro, payLaterBy } (payment by hand) or { errors }
 *
 * Whether the form is shown at all, and how its signups are paid, is NEXT_PUBLIC_SIGNUP's
 * (signupFrom, below). `next dev` without NEXT_PUBLIC_MEMBER_API runs the form against
 * lib/member-api-mock.ts.
 *
 * Every response is parsed before use. It comes from another service, and a link, an amount or
 * a redirect on this page must never be something that service did not mean to send.
 */

export type Plan = {
  readonly code: string;
  readonly name: string;
  readonly priceKr: number;
  /** One payment covers the household, up to eight people. */
  readonly household: boolean;
  /** Who may choose it, by birth year: born in `bornFrom` or later, in `bornUntil` or earlier. Null: open at that end. */
  readonly bornFrom: number | null;
  readonly bornUntil: number | null;
};

export type Offer = {
  readonly club: string;
  readonly season: number;
  /** False once the season is over and the next one is not on sale yet. */
  readonly open: boolean;
  readonly plans: readonly Plan[];
  /** Gym access for one person joining today, valid to the end of the season. Under 12 is free. */
  readonly gymKr: { readonly adult: number; readonly junior: number; readonly pensioner: number };
  readonly stadgarUrl: string | null;
  readonly privacyUrl: string;
  /**
   * How to pay when the club takes payments by hand: a signup is then answered with a reference
   * instead of a checkout. `payLaterBy` (YYYY-MM-DD) is set while paying later is on offer.
   * Null means card payment through a checkout.
   */
  readonly manual: { readonly swish: string; readonly bankgiro: string; readonly payLaterBy: string | null } | null;
};

export type QuoteLine = { readonly label: string; readonly amountKr: number };
export type Quote = { readonly lines: readonly QuoteLine[]; readonly totalKr: number };

/** One person as the signup sends them, apart from the personnummer (see SignupRequest). */
export type SignupPerson = {
  readonly firstName: string;
  readonly lastName: string;
  readonly birthYear: number;
  readonly email: string;
  readonly phone: string;
  readonly gym: boolean;
  readonly tavlingslicens: boolean;
  readonly wantsPaddling: boolean;
  readonly paddlingGroups: readonly string[];
  readonly guardianName: string;
  readonly guardianContact: string;
};

/** One person as the quote sees them: what the price depends on, and nothing else about them. */
export type DraftPerson = Pick<SignupPerson, "firstName" | "lastName" | "birthYear" | "gym" | "tavlingslicens">;
export type Draft = { readonly planCode: string; readonly people: readonly DraftPerson[] };
/** The personnummer travels once, with the signup itself; a quote is asked for often and never carries it. */
export type SignupRequest = {
  readonly planCode: string;
  readonly people: readonly (SignupPerson & { readonly personnummer: string })[];
  readonly stadgarConsent: boolean;
  readonly stadningConsent: boolean;
  /** Only honoured while the offer has a `payLaterBy`. */
  readonly payLater: boolean;
};

export type SignupResult =
  | { readonly ok: true; readonly kind: "checkout"; readonly checkoutUrl: string }
  /** Payment by hand: what to pay, to which number, by when, and the reference to write on the payment. */
  | { readonly ok: true; readonly kind: "manual"; readonly reference: string; readonly totalKr: number; readonly swish: string; readonly bankgiro: string; readonly payLaterBy: string | null }
  /** `fixable`: the answer is about what was filled in (400). Otherwise the signup failed on our side. */
  | { readonly ok: false; readonly fixable: boolean; readonly errors: readonly string[] };

export type MemberApi = {
  readonly offer: () => Promise<Offer>;
  readonly quote: (draft: Draft) => Promise<Quote>;
  readonly signup: (request: SignupRequest) => Promise<SignupResult>;
};

// ---------- Parsing what comes back ----------

type Json = Record<string, unknown>;

function record(value: unknown, what: string): Json {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${what}: expected an object`);
  return value as Json;
}

function list(value: unknown, what: string): readonly unknown[] {
  if (!Array.isArray(value)) throw new Error(`${what}: expected a list`);
  return value;
}

function text(value: unknown, what: string): string {
  if (typeof value !== "string") throw new Error(`${what}: expected a string`);
  return value;
}

function kronor(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 1_000_000) {
    throw new Error(`${what}: expected a whole number of kronor`);
  }
  return value;
}

/** Any whole year: the limit only guides the form (the API refuses at signup), so a wide one must not take the form down. */
function birthYear(value: unknown, what: string): number | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "number" || !Number.isInteger(value)) throw new Error(`${what}: expected a year`);
  return value;
}

function flag(value: unknown, what: string): boolean {
  if (typeof value !== "boolean") throw new Error(`${what}: expected true or false`);
  return value;
}

/** Links shown on the page go to https only: no javascript:, data: or plain http. */
function httpsUrl(value: unknown, what: string): string {
  const url = new URL(text(value, what));
  if (url.protocol !== "https:") throw new Error(`${what}: expected an https URL`);
  return url.href;
}

/** Where a successful signup may send the visitor: Stripe's own checkout page and nowhere else. */
export const isCheckoutUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "checkout.stripe.com";
  } catch {
    return false;
  }
};

/** A Swish or bankgiro number is shown as "pay to this": digits, spaces and dashes only. */
function accountNumber(value: unknown, what: string): string {
  const number = text(value, what);
  if (!/^[0-9][0-9 -]{3,20}$/.test(number)) throw new Error(`${what}: expected an account number`);
  return number;
}

/** How to pay by hand, as both the offer and the answer to a signup carry it. */
function howToPay(m: Json, what: string): NonNullable<Offer["manual"]> {
  const later = m["payLaterBy"];
  // A real day of the calendar, not only the shape of one: the page formats it, and 2027-13-45 would throw there.
  const isDate = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().startsWith(value);
  if (later !== null && (typeof later !== "string" || !isDate(later))) throw new Error(`${what}.payLaterBy: expected a date`);
  return { swish: accountNumber(m["swish"], `${what}.swish`), bankgiro: accountNumber(m["bankgiro"], `${what}.bankgiro`), payLaterBy: later };
}

const parseManual = (value: unknown): Offer["manual"] => (value === null || value === undefined ? null : howToPay(record(value, "manual"), "manual"));

export function parseOffer(json: unknown): Offer {
  const o = record(json, "offer");
  const gym = record(o["gymKr"], "gymKr");
  const plans = list(o["plans"], "plans").map((value, i) => {
    const p = record(value, `plans[${i}]`);
    return {
      code: text(p["code"], `plans[${i}].code`),
      name: text(p["name"], `plans[${i}].name`),
      priceKr: kronor(p["priceKr"], `plans[${i}].priceKr`),
      household: flag(p["household"], `plans[${i}].household`),
      // An API that does not send them has no limits.
      bornFrom: birthYear(p["bornFrom"], `plans[${i}].bornFrom`),
      bornUntil: birthYear(p["bornUntil"], `plans[${i}].bornUntil`),
    };
  });
  const season = o["season"];
  if (typeof season !== "number" || !Number.isInteger(season) || season < 2000 || season > 2200) {
    throw new Error("season: expected a year");
  }
  return {
    club: text(o["club"], "club"),
    season,
    open: flag(o["open"], "open"),
    plans,
    gymKr: {
      adult: kronor(gym["adult"], "gymKr.adult"),
      junior: kronor(gym["junior"], "gymKr.junior"),
      pensioner: kronor(gym["pensioner"], "gymKr.pensioner"),
    },
    stadgarUrl: o["stadgarUrl"] === null ? null : httpsUrl(o["stadgarUrl"], "stadgarUrl"),
    privacyUrl: httpsUrl(o["privacyUrl"], "privacyUrl"),
    manual: parseManual(o["manual"]),
  };
}

export function parseQuote(json: unknown): Quote {
  const o = record(json, "quote");
  const lines = list(o["lines"], "lines").map((value, i) => {
    const line = record(value, `lines[${i}]`);
    return { label: text(line["label"], `lines[${i}].label`), amountKr: kronor(line["amountKr"], `lines[${i}].amountKr`) };
  });
  const totalKr = kronor(o["totalKr"], "totalKr");
  // The total is what the visitor agrees to pay; it has to be the sum of what they were shown.
  if (lines.reduce((sum, line) => sum + line.amountKr, 0) !== totalKr) throw new Error("totalKr: not the sum of the lines");
  return { lines, totalKr };
}

/** Shown under the heading "Anmälan gick inte igenom:", so it only says what to do. */
const GENERIC_FAILURE = "Försök igen om en stund.";

export function parseSignupResponse(status: number, json: unknown): SignupResult {
  try {
    const o = record(json, "signup");
    if (status >= 200 && status < 300) {
      if (typeof o["reference"] === "string") {
        // Shown to the visitor as what to write on the payment: a short code and nothing else.
        if (!/^[A-Z0-9-]{4,20}$/.test(o["reference"])) throw new Error("reference: expected a short code");
        // How to pay comes with the answer: what the offer said when the page loaded may be old.
        return { ok: true, kind: "manual", reference: o["reference"], totalKr: kronor(o["totalKr"], "totalKr"), ...howToPay(o, "signup") };
      }
      const url = text(o["url"], "url");
      return isCheckoutUrl(url) ? { ok: true, kind: "checkout", checkoutUrl: url } : { ok: false, fixable: false, errors: [GENERIC_FAILURE] };
    }
    const errors = list(o["errors"], "errors")
      .filter((e): e is string => typeof e === "string")
      .slice(0, 12);
    return { ok: false, fixable: status === 400 && errors.length > 0, errors: errors.length > 0 ? errors : [GENERIC_FAILURE] };
  } catch {
    return { ok: false, fixable: false, errors: [GENERIC_FAILURE] };
  }
}

// ---------- The live client ----------

/**
 * The API's origin, from NEXT_PUBLIC_MEMBER_API (or the variable named). Anything but https (or
 * http on localhost) is a build error, and so is a path: the API is served at the root, and a
 * prefix would be dropped.
 */
export function apiOrigin(base: string, variable = "NEXT_PUBLIC_MEMBER_API"): string {
  const url = new URL(base);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error(`${variable} must be an origin, without a path: ${base}`);
  const local = url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (url.protocol !== "https:" && !local) throw new Error(`${variable} must be https: ${base}`);
  return url.origin;
}

/** How the API takes payment, as its offer says (fff-api's PAYMENT): by hand when it gives where to pay, else by card. */
export const paymentOf = (offer: Offer): "manual" | "card" => (offer.manual === null ? "card" : "manual");

/** How members sign up, as NEXT_PUBLIC_SIGNUP chooses (signupFrom). */
export type Signup =
  | { readonly mode: "closed" }
  /** The club's own form, paid by Swish or bankgiro ("manual") or by card through Stripe ("card"). Null: the test data. */
  | { readonly mode: "manual" | "card"; readonly api: string | null }
  /** The club's signup page in Mina föreningar. */
  | { readonly mode: "mina-foreningar"; readonly url: string };

const SIGNUP_MODES = ["closed", "manual", "card", "mina-foreningar"] as const;

/**
 * How members sign up, from NEXT_PUBLIC_SIGNUP: "closed" (also when unset), "manual", "card" or
 * "mina-foreningar". The form's two need NEXT_PUBLIC_MEMBER_API, except in `next dev`, where
 * without it they run on the test data; "mina-foreningar" needs NEXT_PUBLIC_MINA_FORENINGAR_URL,
 * https only. An unknown way, a missing address, or an address the chosen way does not use is a
 * build error: the site never ships one way with another's settings left in.
 */
export function signupFrom(
  env: { readonly signup?: string | undefined; readonly memberApi?: string | undefined; readonly minaForeningar?: string | undefined },
  production: boolean,
): Signup {
  const mode = env.signup?.trim() || "closed";
  const api = env.memberApi?.trim() || null;
  const url = env.minaForeningar?.trim() || null;
  const unused = (name: string) => new Error(`NEXT_PUBLIC_SIGNUP is "${mode}", which does not use ${name}: unset it`);
  switch (mode) {
    case "closed":
      if (api !== null) throw unused("NEXT_PUBLIC_MEMBER_API");
      if (url !== null) throw unused("NEXT_PUBLIC_MINA_FORENINGAR_URL");
      return { mode };
    case "manual":
    case "card":
      if (url !== null) throw unused("NEXT_PUBLIC_MINA_FORENINGAR_URL");
      if (api === null && production) throw new Error(`NEXT_PUBLIC_SIGNUP "${mode}" needs NEXT_PUBLIC_MEMBER_API`);
      return { mode, api: api === null ? null : apiOrigin(api) };
    case "mina-foreningar": {
      if (api !== null) throw unused("NEXT_PUBLIC_MEMBER_API");
      if (url === null) throw new Error(`NEXT_PUBLIC_SIGNUP "${mode}" needs NEXT_PUBLIC_MINA_FORENINGAR_URL`);
      const page = new URL(url);
      if (page.protocol !== "https:") throw new Error(`NEXT_PUBLIC_MINA_FORENINGAR_URL must be https: ${url}`);
      return { mode, url: page.href };
    }
    default:
      throw new Error(`NEXT_PUBLIC_SIGNUP must be ${SIGNUP_MODES.map((m) => `"${m}"`).join(", ")}, not "${mode}"`);
  }
}

export function httpMemberApi(base: string, slug: string): MemberApi {
  const origin = apiOrigin(base);
  const club = encodeURIComponent(slug);
  // No cookies either way: the signup path is anonymous by design.
  const send = (path: string, body?: unknown): Promise<Response> =>
    fetch(`${origin}${path}`, {
      method: body === undefined ? "GET" : "POST",
      mode: "cors",
      credentials: "omit",
      headers: body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15_000),
    });

  return {
    offer: async () => {
      const response = await send(`/api/g/${club}/offer`);
      if (!response.ok) throw new Error(`offer: HTTP ${response.status}`);
      return parseOffer(await response.json());
    },
    quote: async (draft) => {
      const response = await send(`/api/g/${club}/quote`, draft);
      if (!response.ok) throw new Error(`quote: HTTP ${response.status}`);
      return parseQuote(await response.json());
    },
    signup: async (request) => {
      const response = await send("/api/signup", { slug, ...request });
      const json: unknown = await response.json().catch(() => null);
      return parseSignupResponse(response.status, json);
    },
  };
}
