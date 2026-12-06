"use client";

import { type ReactNode, useEffect, useRef } from "react";

/**
 * The menu on narrow screens: a <details>, so it opens without JavaScript. With JavaScript it also
 * closes on a tap outside it, on a choice in it, on a link followed elsewhere and on back or
 * forward. The layout outlives a navigation, so without that it would stay open over the next page.
 */
export function MenuDisclosure({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  // pointerup for a tap: iOS Safari does not pass a tap on a plain element (text, a photo) up to a
  // click listener on the document, and a touch that scrolls the page ends in pointercancel
  // instead, so scrolling with the menu open leaves it open. click for the keyboard: Enter on a
  // link outside the menu, even one to the page already open, fires no pointerup. popstate for
  // back, forward and a swipe back, which tap nothing; it also fires between addresses that differ
  // only after the #. Nothing closes the menu on mount, so one opened before the page hydrated
  // stays open, and nothing remounts it, so keyboard focus on "Meny" survives.
  useEffect(() => {
    const close = () => {
      if (ref.current) ref.current.open = false;
    };
    const closeOutside = (event: Event) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerup", closeOutside);
    document.addEventListener("click", closeOutside);
    window.addEventListener("popstate", close);
    return () => {
      document.removeEventListener("pointerup", closeOutside);
      document.removeEventListener("click", closeOutside);
      window.removeEventListener("popstate", close);
    };
  }, []);

  // A choice closes it on click, not on pointerup: closing earlier would hide the link before the
  // click reaches it.
  return (
    <details
      ref={ref}
      className="nav__disclosure"
      onClick={(event) => {
        if ((event.target as Element).closest("a")) event.currentTarget.open = false;
      }}
    >
      {children}
    </details>
  );
}
