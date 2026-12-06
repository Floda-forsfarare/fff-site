/** The part of a window the top link touches, so a test can stand in for it. */
export type TopWindow = {
  location: { pathname: string; search: string };
  history: { replaceState(state: null, unused: string, url: string): void };
  scrollTo(options: { top: number }): void;
};

/**
 * Handles a click on a link to the top of the page it points at: stays on the page, drops any #
 * from the address and scrolls to the top. Returns false when the click is left to Next.
 * The # is dropped here, not by Next: Next only knows a # it put there itself, not one a native
 * fragment link (the skip link's #innehall) added. The state is null so that Next's own
 * replaceState takes the new address in; given its own state back, it would skip that step.
 */
export function goToTop(href: string, win: TopWindow): boolean {
  if (win.location.pathname !== href) return false;
  win.history.replaceState(null, "", win.location.pathname + win.location.search);
  win.scrollTo({ top: 0 });
  return true;
}
