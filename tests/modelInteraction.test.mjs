import test from "node:test";
import assert from "node:assert/strict";
import { canRotate, touchSwipe, whenArmVisible } from "../src/robotics/modelInteraction.js";

test("Vertical gestures scroll the page, horizontal ones turn the model", () => {
  const canvas = { dataset: { touchMode: "scroll" } };
  const at = (clientX, clientY) => ({ clientX, clientY, pointerType: "touch" });
  const scroll = touchSwipe(canvas, at(10, 10));
  assert.equal(canRotate(scroll, at(12, 8)), false);
  assert.equal(canRotate(scroll, at(16, 25)), false);
  assert.equal(canRotate(scroll, at(75, 26)), false);
  const horizontal = touchSwipe(canvas, at(100, 10));
  assert.equal(canRotate(horizontal, at(80, 15)), true);
  assert.equal(canRotate(horizontal, at(80, 75)), true);
  assert.equal(touchSwipe(canvas, { pointerType: "mouse" }), null);
  canvas.dataset.touchMode = "free";
  assert.equal(touchSwipe(canvas, at(50, 10)), null);
  assert.equal(canRotate(null, at(50, 90)), true);
});

function armViewport(saveData = false) {
  const doc = new EventTarget();
  const view = { starts: 0, doc };
  const canvas = { ownerDocument: doc };
  doc.defaultView = {
    navigator: { connection: { saveData } },
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ getPropertyValue: () => "108.5px" }),
    IntersectionObserver: class {
      constructor(callback, options) {
        view.margin = options.rootMargin;
        view.notify = (...states) => callback(states.map(isIntersecting => ({ isIntersecting })));
      }
      observe(element) { assert.equal(element, canvas); }
      disconnect() { view.disconnected = true; }
    },
  };
  view.stop = whenArmVisible(canvas, () => view.starts++);
  return view;
}

test("Direct links below robotics skip the viewer until the arm approaches the visible area", () => {
  const view = armViewport();
  assert.equal(view.margin, "-109px 0px 180px 0px");
  view.notify(false);
  view.notify(true, false);
  assert.equal(view.starts, 0);
  view.notify(true);
  assert.equal(view.disconnected, true);
  view.notify(true);
  assert.equal(view.starts, 1);
});

test("Hidden tabs, data saving and unmounts avoid unnecessary mesh requests", () => {
  const view = armViewport(true);
  assert.equal(view.margin, "-109px 0px 0px 0px");
  view.doc.hidden = true;
  view.notify(true);
  assert.equal(view.starts, 0);
  view.doc.hidden = false;
  view.doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(view.starts, 1);

  const removed = armViewport();
  removed.stop();
  removed.notify(true);
  removed.doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(removed.starts, 0);
});
