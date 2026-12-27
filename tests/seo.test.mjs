import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import pageMetadata from "../scripts/metadata.mjs";
import { metadata, updateMetadata } from "../src/seo.js";

const template = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const base = "https://changjianxiong.com";

test("static documents describe each published route before JavaScript runs", () => {
  const files = { "index.html": { source: template } };
  const context = { emitFile(asset) { files[asset.fileName] = asset; } };
  pageMetadata().generateBundle.call(context, {}, files);
  const sitemap = files["sitemap.xml"].source;
  const titles = new Set();
  for (const path of ["/", "/about", "/projects", "/resume", "/contact"]) {
    const html = files[(path.slice(1) || "index") + ".html"].source;
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    titles.add(title);
    assert.ok(html.includes(`<link rel="canonical" href="${base + path}"`));
    assert.ok(html.includes(`property="og:url" content="${base + path}"`));
    assert.ok(html.includes(`property="og:title" content="${title}"`));
    assert.ok(html.includes(`name="twitter:title" content="${title}"`));
    assert.ok(html.includes(`property="og:image" content="${base}/portfolio-social.jpg"`));
    assert.ok(sitemap.includes(`<loc>${base + path}</loc>`));
  }
  assert.equal(titles.size, 5);
  assert.match(files["island.html"].source, /noindex/);
  assert.doesNotMatch(sitemap, /island/);
  const person = JSON.parse(template.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(person["@type"], "Person");
  assert.ok(person.sameAs.includes("https://github.com/edwardxcj"));
  assert.ok(person.sameAs.includes("https://www.linkedin.com/in/changjian-xiong/"));
});

test("the embedded homepage uses the canonical home URL in development", () => {
  const plugin = pageMetadata();
  const render = originalUrl => plugin.transformIndexHtml(template, { server: {}, originalUrl });
  assert.equal(render("/?preview=portfolio"), render("/"));
  assert.ok(render("/projects/").includes(`rel="canonical" href="${base}/projects"`));
});

test("client navigation updates share cards and restores indexing after the island", () => {
  const nodes = {};
  const doc = { head: { querySelector: key => nodes[key] ??= {} } };
  updateMetadata("/island", doc);
  assert.match(nodes['meta[name="robots"]'].content, /noindex/);
  updateMetadata("/about/", doc);
  assert.equal(doc.title, metadata("/about").title);
  assert.equal(nodes['link[rel="canonical"]'].href, base + "/about");
  assert.equal(nodes['meta[property="og:url"]'].content, base + "/about");
  assert.equal(nodes['meta[name="twitter:title"]'].content, doc.title);
  assert.doesNotMatch(nodes['meta[name="robots"]'].content, /noindex/);
});
