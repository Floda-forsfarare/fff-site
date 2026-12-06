"use client";

import type { ReactNode } from "react";
import NextLink from "next/link";
import { goToTop } from "@/lib/page-top";

/**
 * A link to the top of a page. Followed on the page it points at, it would go to the address
 * already open: Next does not scroll that (only a change after the # forces a scroll) and fetches
 * the page again, and if that fetch fails it loads the page anew, losing a half-filled form. So
 * there the click stays on the page and only scrolls to the top.
 */
export function PageTopLink({ href, className, children }: { href: string; className?: string; children: ReactNode }) {
  return (
    <NextLink
      href={href}
      className={className}
      onClick={(event) => {
        // A modified click opens a new tab or window; the page left behind stays where it is.
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (goToTop(href, window)) event.preventDefault();
      }}
    >
      {children}
    </NextLink>
  );
}
