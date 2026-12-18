import type { ReportsSetup } from "./reports-api.ts";

/** Where Cloudflare Turnstile's script and frame come from. */
const TURNSTILE = "https://challenges.cloudflare.com";

/**
 * Security headers for every response. The site is a static export, which Next cannot add headers
 * to, so `scripts/headers.ts` writes them into `out/_headers`, which Cloudflare applies to every
 * file it serves. Verify with `curl -D -` against the deployed site, never by reading this file.
 *
 * The site embeds no frames of its own, so they are switched off, but for Cloudflare Turnstile's
 * while the page for fault reports takes them (NEXT_PUBLIC_REPORTS "open"): its robot check is a
 * frame from challenges.cloudflare.com, and its script comes from there too. `form-action` stays
 * 'self' rather than 'none' because Next's built-in error page reloads through a same-origin form. There is no
 * `script-src`: Next's inline bootstrap would need a nonce, and a nonce makes every page dynamic.
 * The content itself carries no script (see test/pages.test.ts).
 *
 * The membership form sends names and e-mail addresses, and so may the fault reports, so a page
 * may talk to its own origin and to the API (NEXT_PUBLIC_MEMBER_API and NEXT_PUBLIC_REPORTS_API at
 * build time) and nowhere else.
 */
export function securityHeaders(memberApi: string | undefined, reports: ReportsSetup = { mode: "closed" }): readonly { readonly key: string; readonly value: string }[] {
  const apis = new Set([memberApi?.trim(), reports.mode === "open" ? reports.api : undefined].filter((api): api is string => Boolean(api)).map((api) => new URL(api).origin));
  return [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Content-Security-Policy",
      value: [
        "frame-ancestors 'none'",
        `frame-src ${reports.mode === "open" ? TURNSTILE : "'none'"}`,
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
        ["connect-src 'self'", ...apis].join(" "),
      ].join("; "),
    },
  ];
}
