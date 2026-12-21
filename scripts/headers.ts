/**
 * Writes out/_headers after `next build`: the security headers (lib/security-headers.ts) for every
 * path, and a year's cache for Next's own files, whose names change with their content. In the
 * format Cloudflare's static assets read; rules for the same path add up. Part of `npm run build`.
 */
import { writeFileSync } from "node:fs";
import path from "node:path";

import { reportsFromEnv } from "../lib/reports-api.ts";
import { securityHeaders } from "../lib/security-headers.ts";

const lines = securityHeaders(process.env["NEXT_PUBLIC_MEMBER_API"], reportsFromEnv(process.env)).map(({ key, value }) => `  ${key}: ${value}`);
const immutable = "/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n";
writeFileSync(path.join(import.meta.dirname, "..", "out", "_headers"), `/*\n${lines.join("\n")}\n${immutable}`);
