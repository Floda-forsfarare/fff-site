/**
 * Security headers for every response. The site is a static export, which Next cannot add headers
 * to, so `scripts/headers.ts` writes them into `out/_headers`, which Cloudflare applies to every
 * file it serves. Verify with `curl -D -` against the deployed site, never by reading this file.
 *
 * The site embeds no frames, so they are switched off outright. `form-action` stays 'self' rather
 * than 'none' because Next's built-in error page reloads through a same-origin form. There is no
 * `script-src`: Next's inline bootstrap would need a nonce, and a nonce makes every page dynamic.
 * The content itself carries no script (see test/pages.test.ts).
 *
 * The membership form sends names and e-mail addresses, so a page may talk to its own origin and
 * to the membership API (NEXT_PUBLIC_MEMBER_API at build time) and nowhere else.
 */
export function securityHeaders(memberApi: string | undefined): readonly { readonly key: string; readonly value: string }[] {
  const api = memberApi?.trim();
  return [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Content-Security-Policy",
      value: [
        "frame-ancestors 'none'",
        "frame-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
        `connect-src 'self'${api ? ` ${new URL(api).origin}` : ""}`,
      ].join("; "),
    },
  ];
}
