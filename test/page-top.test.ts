/** The top link on the page it points at, after the skip link put #innehall in the address. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { goToTop, type TopWindow } from "../lib/page-top.ts";

const PAGE = "/foreningen/bli-medlem-i-floda-forsfarare/";

function fakeWindow(pathname: string) {
  const calls = { replaced: [] as [unknown, string][], scrolled: 0 };
  const win: TopWindow = {
    location: { pathname, search: "" },
    history: { replaceState: (state, _u, url) => void calls.replaced.push([state, url]) },
    scrollTo: () => void calls.scrolled++,
  };
  return { win, calls };
}

test("on its own page it scrolls to the top and leaves no # in the address", () => {
  const { win, calls } = fakeWindow(PAGE);
  assert.equal(goToTop(PAGE, win), true);
  // null, so that Next's replaceState takes the new address into its router state.
  assert.deepEqual(calls.replaced, [[null, PAGE]]);
  assert.equal(calls.scrolled, 1);
});

test("on another page it leaves the click to Next", () => {
  const { win, calls } = fakeWindow("/");
  assert.equal(goToTop(PAGE, win), false);
  assert.equal(calls.scrolled, 0);
});
