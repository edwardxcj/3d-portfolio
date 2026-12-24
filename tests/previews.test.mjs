import assert from "node:assert/strict";
import test from "node:test";
import { portfolioFrame, previewMessage } from "../src/components/previewFrame.js";

const parent = "https://changjianxiong.com";
const star = "https://guanxingge-ai.netlify.app";
const jobwin = "https://www.jobwinglobal.com";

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
