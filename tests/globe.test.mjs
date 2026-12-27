import assert from "node:assert/strict";
import test from "node:test";
import { mountGlobe } from "../src/robotics/globe.js";

// Observe the land dots and Sydney label drawn by the real canvas renderer.
function globe(t, reduced = false) {
  const view = {};
  const gradient = { addColorStop() {} };
  const noop = () => {};
  const ctx = {
    clearRect() {
      Object.assign(view, { dots: 0, landSum: 0, sydney: false });
    },
    arc(x, y, r) {
      if (r < 1.5) {
        view.dots++;
        view.landSum += x + y;
      }
    },
    fillText(text) {
      if (text === "Sydney") view.sydney = true;
    },
    measureText: () => ({ width: 60 }),
    createRadialGradient: () => gradient,
    createLinearGradient: () => gradient,
  };
  const methods =
    "setTransform save restore translate scale rotate beginPath moveTo lineTo ellipse stroke fill strokeText";
  for (const name of methods.split(" ")) ctx[name] = noop;

  let now = 1000;
  t.mock.method(performance, "now", () => now);
  let id = 0;
  const frames = new Map();
  const media = Object.assign(new EventTarget(), { matches: reduced });
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 500,
    clientHeight: 500,
    dataset: {},
    getContext: () => ctx,
    getBoundingClientRect: () => ({
      left: 80,
      top: 60,
      width: 500,
      height: 500,
    }),
    setPointerCapture(pointer) {
      this.capture = pointer;
    },
    hasPointerCapture(pointer) {
      return this.capture === pointer;
    },
    releasePointerCapture() {
      this.capture = null;
    },
  });
  class Observer {
    observe() {}
    disconnect() {}
  }
  const globals = {
    document: Object.assign(new EventTarget(), { hidden: false }),
    window: Object.assign(new EventTarget(), {
      matchMedia: () => media,
      devicePixelRatio: 2,
    }),
    ResizeObserver: Observer,
    IntersectionObserver: Observer,
    requestAnimationFrame(callback) {
      frames.set(++id, callback);
      return id;
    },
    cancelAnimationFrame: (key) => frames.delete(key),
  };
  let cleanup;
  function dispose() {
    cleanup?.();
    cleanup = null;
  }
  t.after(dispose);
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
    Object.defineProperty(globalThis, key, { value, configurable: true });
  }

  function tick(count = 1, elapsed = 16) {
    for (let i = 0; i < count; i++) {
      now += elapsed;
      const queue = [...frames.values()];
      frames.clear();
      for (const run of queue) run(now);
    }
  }
  function send(type, x = 0, y = 0, extra = {}) {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, "timeStamp", { value: now });
    canvas.dispatchEvent(
      Object.assign(event, {
        clientX: 310 + x,
        clientY: 299 + y,
        button: 0,
        pointerId: 1,
        isPrimary: true,
        pointerType: "mouse",
        ...extra,
      }),
    );
    tick();
  }
  cleanup = mountGlobe(canvas);
  tick();
  return { view, canvas, tick, send, frames, dispose };
}

test("The globe turns continuously past Sydney and draws land on the far side", (t) => {
  const { view, send, tick, frames } = globe(t, true);
  assert.ok(view.sydney);
  let hidden = false;
  let returned = false;
  for (let i = 0; i < 24 && !returned; i++) {
    const previous = view.landSum;
    send("pointerdown");
    send("pointermove", 100);
    send("pointerup", 100);
    assert.notEqual(view.landSum, previous);
    // Even the Pacific-facing view contains hundreds of land dots. A map
    // culled at startup leaves an empty hemisphere on the reverse side.
    assert.ok(view.dots > 500, "land dots: " + view.dots);
    if (!view.sydney) hidden = true;
    else if (hidden) returned = true;
  }
  assert.ok(hidden && returned);
  const released = view.landSum;
  tick(30);
  assert.equal(view.landSum, released);
  assert.equal(frames.size, 0);
});

test("Vertical drags, arrow keys and reset work with reduced motion", (t) => {
  const { view, send } = globe(t, true);
  const original = view.landSum;
  const finger = { pointerType: "touch" };
  send("pointerdown", 0, 0, finger);
  send("pointermove", 0, -90, finger);
  send("pointerup", 0, -90, finger);
  assert.notEqual(view.landSum, original);
  send("dblclick");
  assert.equal(view.landSum, original);
  send("keydown", 0, 0, { key: "ArrowLeft" });
  assert.notEqual(view.landSum, original);
  send("keydown", 0, 0, { key: "Home" });
  assert.equal(view.landSum, original);
});

test("Cancelled pointers stop dragging and unmount removes input and animation", (t) => {
  const { canvas, send, view, tick, frames, dispose } = globe(t);
  send("pointerenter");
  send("pointerdown");
  assert.ok(canvas.hasPointerCapture(1));
  const before = view.landSum;
  send("pointermove", 25, 0, { pointerId: 2, isPrimary: false });
  assert.equal(view.landSum, before);
  send("pointermove", 25);
  assert.notEqual(view.landSum, before);
  send("pointercancel", 25);
  const cancelled = view.landSum;
  send("pointermove", 130);
  assert.equal(view.landSum, cancelled);

  send("pointerdown");
  send("pointermove", 40);
  send("pointermove", 85);
  send("pointerup", 85);
  const released = view.landSum;
  tick(4);
  assert.notEqual(view.landSum, released, "a quick release should coast");
  send("pointerdown");
  send("pointermove", 10);
  assert.ok(canvas.hasPointerCapture(1));
  dispose();
  assert.ok(!canvas.hasPointerCapture(1));
  assert.equal(frames.size, 0);
  const stopped = view.landSum;
  send("pointerdown");
  send("pointermove", -75);
  tick(5);
  assert.equal(view.landSum, stopped);
  assert.equal(frames.size, 0);
});

test("Hover pauses idle rotation and a stationary release retains the chosen view", (t) => {
  const { view, tick, send, frames, canvas } = globe(t);
  const initial = view.landSum;
  tick(1, 2300);
  tick(5);
  assert.notEqual(view.landSum, initial);
  send("pointerenter");
  const hovered = view.landSum;
  tick(10);
  assert.equal(view.landSum, hovered);
  assert.equal(frames.size, 0);

  send("pointerdown");
  send("pointermove", 75, 10);
  const placed = view.landSum;
  assert.notEqual(placed, hovered);
  tick(8);
  send("pointerup", 75, 10);
  assert.ok(!canvas.hasPointerCapture(1));
  send("pointermove", -50);
  send("pointerleave");
  tick(15);
  assert.equal(view.landSum, placed);
  tick(1, 4000);
  tick(5);
  assert.notEqual(view.landSum, placed);
});

test("Touch scrolling leaves the globe still until a swipe or free drag", (t) => {
  const { canvas, view, send } = globe(t, true);
  const start = view.landSum;
  const touch = { pointerType: "touch" };
  canvas.dataset.touchMode = "scroll";
  send("pointerdown", 0, 0, touch);
  send("pointermove", 4, 21, touch);
  send("pointercancel", 4, 21, touch);
  assert.equal(view.landSum, start);
  send("pointerdown", 0, 0, touch);
  send("pointermove", 80, 4, touch);
  send("pointerup", 80, 4, touch);
  assert.notEqual(view.landSum, start);
  send("dblclick");
  assert.equal(view.landSum, start);
  canvas.dataset.touchMode = "free";
  send("pointerdown", 0, 0, touch);
  send("pointermove", 0, 70, touch);
  send("pointerup", 0, 70, touch);
  assert.notEqual(view.landSum, start);
});
