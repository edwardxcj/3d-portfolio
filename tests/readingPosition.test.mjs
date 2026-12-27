import assert from "node:assert/strict";
import test from "node:test";
import { hasPosition, trackPosition } from "../src/readingPosition.js";

function viewport() {
  const win = new EventTarget();
  win.innerWidth = 390;
  win.scrollY = 0;
  win.scrollTo = ({ top }) => { win.scrollY = top; };
  const doc = new EventTarget();
  doc.links = [];
  doc.getElementById = id => doc.button?.id === id ? doc.button : null;
  doc.closest = () => doc.button ?? doc.links[0];
  win.document = doc;
  return win;
}

test("Back restores the previous list visit and focuses its remounted case button", () => {
  const win = viewport();
  const doc = win.document;
  const id = "jobwin-study-trigger";
  const leave = trackPosition(win, "list", false);
  doc.button = { id };
  win.scrollY = 1780;
  // A tap can navigate before the next scroll event or without a focus event.
  doc.dispatchEvent(new Event("click"));
  leave();
  assert.equal(hasPosition("list"), true);
  const close = trackPosition(win, "study", false);
  win.scrollY = 2300;
  win.dispatchEvent(new Event("scroll"));
  close();

  let focus;
  doc.button = { id, focus: options => { focus = options; } };
  trackPosition(win, "list", true)();
  assert.equal(win.scrollY, 1780);
  assert.deepEqual(focus, { preventScroll: true });
  trackPosition(win, "study", true)();
  assert.equal(win.scrollY, 2300);
});

test("After rotation the matching homepage link is centred even if links changed order", () => {
  const win = viewport();
  const doc = win.document;
  const link = href => ({ matches: selector => selector === "a[href]", getAttribute: () => href });
  doc.links = [link("/projects/zeronet")];
  const leave = trackPosition(win, "carousel", false);
  doc.dispatchEvent(new Event("focusin"));
  leave();

  let centred;
  win.innerWidth = 844;
  doc.links = [link("/projects"), {
    ...link("/projects/zeronet"),
    focus() {},
    scrollIntoView: options => { centred = options.block; },
  }];
  trackPosition(win, "carousel", true)();
  assert.equal(centred, "center");
});

test("New visits with the same URL have independent scroll positions", () => {
  const win = viewport();
  win.scrollY = 120;
  trackPosition(win, "first", false)();
  win.scrollY = 700;
  assert.equal(hasPosition("second"), false);
  trackPosition(win, "second", true)();
  assert.equal(win.scrollY, 700);
  trackPosition(win, "first", true)();
  assert.equal(win.scrollY, 120);
  trackPosition(win, "second", true)();
  assert.equal(win.scrollY, 700);
});
