import assert from "node:assert/strict";
import test from "node:test";
import { observePreview, portfolioFrame, previewMessage } from "../src/components/previewFrame.js";

const parent = "https://changjianxiong.com";
const star = "https://guanxingge-ai.netlify.app";
const jobwin = "https://www.jobwinglobal.com";

function previewViewport(preload, saveData = false) {
  const events = {};
  const doc = new EventTarget();
  doc.defaultView = {
    navigator: { connection: { saveData } },
    getComputedStyle: () => ({ getPropertyValue: () => "108px" }),
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class {
      constructor(callback) { events.resize = width => callback([{ contentRect: { width } }]); }
      observe() {}
      disconnect() {}
    },
    IntersectionObserver: class {
      constructor(callback, { rootMargin }) {
        events[rootMargin === "-108px 0px 0px" ? "visible" : rootMargin] = shown =>
          callback([{ isIntersecting: shown, intersectionRatio: Number(shown) }]);
      }
      observe() {}
      disconnect() {}
    },
    setTimeout(callback, ms) {
      events.timer = callback;
      events.delay = ms;
      return callback;
    },
    clearTimeout(handle) { if (events.timer === handle) events.timer = undefined; },
  };
  const element = { ownerDocument: doc, clientWidth: 640 };
  events.hide = hidden => {
    doc.hidden = hidden;
    doc.dispatchEvent(new Event("visibilitychange"));
  };
  events.disconnect = observePreview(element, 1280, preload, scale => { events.scale = scale; });
  return events;
}

test("A nearby feed survives short scrolls and tab switches, then expires", () => {
  const view = previewViewport(true);
  view["-108px 0px 480px"](true);
  assert.equal(view.scale, 0.5);
  assert.equal(view.delay, 45_000);
  view.visible(true);
  assert.equal(view.timer, undefined);
  view.visible(false);
  const release = view.timer;
  view.resize(320);
  assert.equal(view.timer, release);
  assert.equal(view.scale, 0.25);
  view.visible(true);
  assert.equal(view.timer, undefined);
  view.hide(true);
  assert.equal(view.scale, 0.25);
  view.hide(false);
  assert.equal(view.timer, undefined);
  view.visible(false);
  view.timer();
  assert.equal(view.scale, 0);
  view.visible(true);
  view.hide(true);
  view.disconnect();
  assert.equal(view.timer, undefined);
});

test("Data saving skips preloading, and normal previews unload immediately", () => {
  const saver = previewViewport(true, true);
  assert.equal(saver["-108px 0px 480px"], undefined);
  saver.visible(true);
  assert.equal(saver.scale, 0.5);
  const regular = previewViewport(false);
  assert.equal(regular["-108px 0px 480px"], undefined);
  regular.visible(true);
  regular.visible(false);
  assert.equal(regular.scale, 0);
  assert.equal(regular.timer, undefined);
});

test("Live frames keep their site's origin, selected theme and exact parent", () => {
  assert.equal(portfolioFrame(jobwin, "/portfolio/", parent), jobwin + "/portfolio/");
  for (const theme of ["lacquer", "onyx"]) {
    const path = "/portfolio/?edition=" + theme + "#home";
    assert.equal(portfolioFrame(star, path, parent), star + path);
    assert.equal(portfolioFrame(star, path, "https://www.changjianxiong.com"),
      star + path.replace("#home", "&www=1#home"));
  }
});

test("Local and untrusted origins cannot start a protected frame", () => {
  for (const url of [parent + ".example.org", "http://localhost:5173", "https://dev.changjianxiong.com"]) {
    assert.equal(portfolioFrame(star, "/portfolio/", url), null);
  }
  assert.throws(() => portfolioFrame(jobwin, "//example.org/", parent));
});

test("Only the current frame and the expected site and project can signal readiness", () => {
  const source = {};
  const data = { type: "preview-ready", id: "jobwin" };
  const event = { data, origin: jobwin, source };
  const read = changes => previewMessage({ ...event, ...changes }, source, jobwin, data.id);
  assert.equal(read({}), "ready");
  for (const origin of ["null", star, jobwin + ".example.org"]) assert.equal(read({ origin }), undefined);
  assert.equal(read({ source: {} }), undefined);
  assert.equal(read({ data: { ...data, id: "star-pavilion" } }), undefined);
  assert.equal(read({ data: { type: "portfolio-scene-ready" } }), undefined);
});

test("The portfolio scene still requests playback and signals readiness separately", () => {
  const source = {};
  const read = type => previewMessage({ origin: parent, source, data: { type } },
    source, parent, "portfolio", true);
  assert.equal(read("preview-playback-request"), "playback");
  assert.equal(read("portfolio-scene-ready"), "ready");
  assert.equal(read("preview-ready"), undefined);
});
