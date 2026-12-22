/**
 * The contract between the clubhouse's page for fault reports and fff-api (fff-api, src/reports.ts):
 *
 *   GET  {origin}/api/reports   the open reports that may be listed       -> { reports }
 *   POST {origin}/api/reports   a report, as multipart form data          -> { reference } or { errors }
 *
 * A report can be something broken, or something that needs seeing to, anywhere in the clubhouse.
 * Whether the page takes reports at all is NEXT_PUBLIC_REPORTS's (reportsFrom, below). Every
 * response is parsed before use: it comes from another service, and what the board types into its
 * spreadsheet comes with it.
 */
import { apiOrigin } from "./member-api.ts";

/** A report as the page lists it. Never the reporter's name or email, nor the photos. */
export type FaultReport = {
  /** Empty for one the board typed into its spreadsheet itself. */
  readonly reference: string;
  readonly what: string;
  readonly description: string;
  /** YYYY-MM-DD, the day it came in, or null for a row the board typed in some other way. */
  readonly reportedOn: string | null;
  /** The board's: "Ny", "Under åtgärd", "Väntar på delar", "Väntar på reparation" or "Väntar på beslut". A fixed report is not listed. */
  readonly status: string;
};

/** The API's own words when it refuses (what to fix, or to wait), else a generic "try again". */
export type SendResult = { readonly ok: true; readonly reference: string } | { readonly ok: false; readonly errors: readonly string[] };

export type ReportsApi = {
  readonly list: () => Promise<readonly FaultReport[]>;
  readonly send: (form: FormData) => Promise<SendResult>;
};

/** What the form sends, at most: as fff-api's src/reports.ts takes it. */
export const MAX_PHOTOS = 3;
export const MAX_WHAT = 120;
export const MAX_DESCRIPTION = 2000;
export const MAX_NAME = 100;

/**
 * The form's fields as fff-api reads them; the photos are added after. `listed` is whether the page
 * may list the report: the API keeps it off the page for "no" and nothing else.
 */
export function reportForm(report: { readonly what: string; readonly description: string; readonly name: string; readonly email: string; readonly listed: boolean }, token: string | null): FormData {
  const data = new FormData();
  for (const field of ["what", "description", "name", "email"] as const) data.set(field, report[field].trim());
  data.set("listed", report.listed ? "yes" : "no");
  if (token !== null) data.set("cf-turnstile-response", token);
  return data;
}

// ---------- Parsing what comes back ----------

/** Shown under "Anmälan gick inte igenom:", so it only says what to do. */
export const GENERIC_FAILURE = "Försök igen om en stund.";
/** A list the board let grow without end is cut, not refused. */
const MAX_LISTED = 200;

const record = (value: unknown, what: string): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error(`${what}: expected an object`);
  return value as Record<string, unknown>;
};
/** Text as the board may have typed it: trimmed, and cut at a length the page can show. */
const text = (value: unknown, what: string, max: number): string => {
  if (typeof value !== "string") throw new Error(`${what}: expected a string`);
  return value.trim().slice(0, max);
};
const isDay = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) && new Date(`${value}T12:00:00Z`).toISOString().startsWith(value);
const dayOrNull = (value: unknown): string | null => (typeof value === "string" && isDay(value) ? value : null);

export function parseReports(json: unknown): FaultReport[] {
  const reports = record(json, "reports")["reports"];
  if (!Array.isArray(reports)) throw new Error("reports: expected a list");
  return reports.slice(0, MAX_LISTED).map((value, i) => {
    const r = record(value, `reports[${i}]`);
    return {
      reference: text(r["reference"], `reports[${i}].reference`, 40),
      what: text(r["what"], `reports[${i}].what`, 200),
      description: text(r["description"], `reports[${i}].description`, MAX_DESCRIPTION),
      reportedOn: dayOrNull(r["reportedOn"]),
      status: text(r["status"], `reports[${i}].status`, 40) || "Ny",
    };
  });
}

export function parseSendResponse(status: number, json: unknown): SendResult {
  try {
    const o = record(json, "report");
    if (status >= 200 && status < 300) {
      const reference = o["reference"];
      // Shown to the reporter: the API's own short code and nothing else.
      return typeof reference === "string" && /^FEL-[0-9A-F]{8}$/.test(reference) ? { ok: true, reference } : { ok: false, errors: [GENERIC_FAILURE] };
    }
    const errors = (Array.isArray(o["errors"]) ? o["errors"] : []).filter((e): e is string => typeof e === "string").slice(0, 12);
    return { ok: false, errors: errors.length > 0 ? errors : [GENERIC_FAILURE] };
  } catch {
    return { ok: false, errors: [GENERIC_FAILURE] };
  }
}

/** "2026-12-16" as "16 december 2026"; anything else as it is. */
export const dayInWords = (value: string): string =>
  isDay(value) ? new Intl.DateTimeFormat("sv-SE", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${value}T12:00:00Z`)) : value;

// ---------- How the page takes reports ----------

export type ReportsSetup =
  /** No form: the page says to mail the club. */
  | { readonly mode: "closed" }
  /** The form and a list of examples, and nothing is sent: pull request previews (unset, `next dev` is closed too). */
  | { readonly mode: "demo" }
  /** The form against fff-api, behind Turnstile with this site key. */
  | { readonly mode: "open"; readonly api: string; readonly siteKey: string };

const MODES = ["closed", "demo", "open"] as const;

/**
 * How the page takes reports, from NEXT_PUBLIC_REPORTS: "closed" (also when unset), "demo" or
 * "open". "open" needs NEXT_PUBLIC_REPORTS_API (fff-api's origin) and NEXT_PUBLIC_TURNSTILE_SITE_KEY
 * (public by design: the widget shows it to every visitor); the other two must have neither, so a
 * build never ships one way with another's settings left in. Anything else is a build error.
 */
export function reportsFrom(env: { readonly mode?: string | undefined; readonly api?: string | undefined; readonly siteKey?: string | undefined }): ReportsSetup {
  const mode = env.mode?.trim() || "closed";
  const api = env.api?.trim() || null;
  const siteKey = env.siteKey?.trim() || null;
  switch (mode) {
    case "closed":
    case "demo":
      if (api !== null || siteKey !== null) throw new Error(`NEXT_PUBLIC_REPORTS is "${mode}", which uses neither NEXT_PUBLIC_REPORTS_API nor NEXT_PUBLIC_TURNSTILE_SITE_KEY: unset them`);
      return { mode };
    case "open":
      if (api === null || siteKey === null) throw new Error('NEXT_PUBLIC_REPORTS "open" needs NEXT_PUBLIC_REPORTS_API and NEXT_PUBLIC_TURNSTILE_SITE_KEY');
      if (!/^[0-9A-Za-z_-]{8,128}$/.test(siteKey)) throw new Error(`NEXT_PUBLIC_TURNSTILE_SITE_KEY does not look like a site key: ${siteKey}`);
      return { mode, api: apiOrigin(api, "NEXT_PUBLIC_REPORTS_API"), siteKey };
    default:
      throw new Error(`NEXT_PUBLIC_REPORTS must be ${MODES.map((m) => `"${m}"`).join(", ")}, not "${mode}"`);
  }
}

/** The same, read from the build's environment: for the page, the headers and the tests alike. */
export const reportsFromEnv = (env: Record<string, string | undefined>): ReportsSetup =>
  reportsFrom({ mode: env["NEXT_PUBLIC_REPORTS"], api: env["NEXT_PUBLIC_REPORTS_API"], siteKey: env["NEXT_PUBLIC_TURNSTILE_SITE_KEY"] });

// ---------- The clients ----------

export function httpReportsApi(origin: string): ReportsApi {
  const url = `${apiOrigin(origin, "NEXT_PUBLIC_REPORTS_API")}/api/reports`;
  return {
    list: async () => {
      // No cookies either way: reporting is anonymous by design.
      const response = await fetch(url, { mode: "cors", credentials: "omit", headers: { Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
      if (!response.ok) throw new Error(`reports: HTTP ${response.status}`);
      return parseReports(await response.json());
    },
    send: async (form) => {
      try {
        // Photos on a slow connection: a minute before giving up.
        const response = await fetch(url, { method: "POST", mode: "cors", credentials: "omit", headers: { Accept: "application/json" }, body: form, signal: AbortSignal.timeout(60_000) });
        return parseSendResponse(response.status, await response.json().catch(() => null));
      } catch {
        return { ok: false, errors: [GENERIC_FAILURE] };
      }
    },
  };
}

/** Examples, so a preview shows the page as it will look; nothing is sent anywhere. */
export const DEMO_REPORTS: readonly FaultReport[] = [
  { reference: "FEL-00000003", what: "Lampan i gymmet är trasig", description: "", reportedOn: "2026-12-16", status: "Ny" },
  { reference: "FEL-00000002", what: "Handtaget på en kökslåda har lossnat", description: "Lådan längst till vänster under diskbänken.", reportedOn: "2026-12-14", status: "Under åtgärd" },
  { reference: "FEL-00000001", what: "Torkrummets fläkt låter", description: "Ett gnisslande ljud när den går.\nHörs mest på morgonen.", reportedOn: "2026-12-10", status: "Väntar på delar" },
];

export const demoReportsApi = (): ReportsApi => ({
  list: async () => DEMO_REPORTS,
  send: async () => ({ ok: true, reference: "FEL-00000000" }),
});
