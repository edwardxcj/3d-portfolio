import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

// Editing generated HTML or changing its line endings can prevent the
// animation from starting even when the document loads successfully.
for (const path of [
  "jobwin/index.html",
  "star-pavilion/index.html",
  "star-pavilion/onyx.html",
]) {
  test(path + " ships a self-contained, playable demo", () => {
    const html = readFileSync(new URL("../public/previews/" + path, import.meta.url), "utf8")
      .replace(/\r\n?/g, "\n");
    const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
    assert.ok(script);
    const hash = createHash("sha256").update(script).digest("base64");
    const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1];
    assert.ok(policy?.includes("default-src 'none'"));
    assert.ok(policy.includes("script-src 'sha256-" + hash + "';"));
    assert.ok(script.includes("preview-ready"));
    assert.ok(script.includes("preview-playback"));
    assert.ok(script.includes(path.split("/")[0]));
    assert.doesNotMatch(html, /<(script|iframe|img)\b[^>]*\ssrc=["'](?!data:)/i);
  });
}
