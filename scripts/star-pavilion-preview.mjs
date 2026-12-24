/* eslint-env node */
// Refresh from an audited Star Pavilion checkout:
// node scripts/star-pavilion-preview.mjs /path/to/guanxingge-ai
// The original rendering modules run inside the sandbox. Only the
// English home layout is included. No application state, endpoints or forms.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

if (!process.argv[2]) throw Error("Pass the path to the Star Pavilion checkout");
const dist = resolve(process.argv[2], "dist");
const source = (path) => readFileSync(resolve(dist, path), "utf8").replace(/\r\n/g, "\n");
const asset = (path) => readFileSync(resolve(dist, path)).toString("base64");
const target = new URL("../public/previews/star-pavilion/", import.meta.url);
const fontLicense = source("Cormorant-OFL.txt");

const tools = [
  ["meihua", "Plum Blossom"], ["yi", "Six Lines"], ["astro", "Birth Chart"],
  ["dice", "Astro Dice"], ["tarot", "Tarot"], ["qimen", "Qi Men"],
];

const utilities = `<div class="utilities">
    <span>BaZi</span><span>My Readings</span>
    <svg class="wave" viewBox="0 0 32 24"><path d="M1 11v2M6 9v6M11 7v10M16 9v6M21 5v14M26 9v6M31 11v2"/></svg>
    <span class="locale"><small>中 ／</small> EN</span>
    <span><svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="10.6"/><path fill="currentColor" stroke="none" d="M14 3.4a10.6 10.6 0 0 0 0 21.2V3.4Z"/><path d="M18.8 5.2q.55 5.45 5.8 5.8-5.25.55-5.8 5.8-.55-5.25-5.8-5.8 5.25-.35 5.8-5.8Z" stroke="none" fill="currentColor"/></svg>Theme</span>
  </div>`;
const bar = `<div class="bar" aria-hidden="true">
    <span><svg viewBox="0 0 24 24"><path d="M4 12h16M12 4v16"/></svg></span>
    <span><svg viewBox="0 0 24 24"><path d="M4 12h16"/></svg></span>
    <span><svg viewBox="0 0 24 24"><path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7"/></svg></span>
    <span><svg viewBox="0 0 24 24"><path class="pause" d="M8 5v14M16 5v14" stroke-width="2.5"/><path class="play" d="M6 4l13 8-13 8z"/></svg></span>
    <span><svg viewBox="0 0 24 24"><path d="M3 9V4h6M15 4h6v5M21 15v5h-6M9 20H3v-5"/></svg></span>
  </div>`;

// Both editions run their own animation clock. Initially follow the viewer's
// motion preference, then honour explicit commands from the preview host.
const playback = `(async () => {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = document.querySelector(".orreryStage");
  const renderer = window.GXPrints || window.GXOrrery;
  let paused = motion.matches;
  function setPaused(value) {
    if (paused === value) return;
    paused = value;
    document.documentElement.toggleAttribute("data-paused", value);
    renderer.pause(value);
  }
  motion.addEventListener("change", event => setPaused(event.matches));
  window.addEventListener("message", event => {
    if (event.source === window.parent && event.data?.type === "preview-playback"
        && typeof event.data.playing === "boolean") setPaused(!event.data.playing);
  });
  await Promise.all([document.fonts.load("30px Cormorant"), document.querySelector(".plate")?.decode()]);
  document.documentElement.toggleAttribute("data-paused", paused);
  renderer.mount(stage, paused);
  // The orrery builds the scene on the first frame and draws on the second.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (stage.querySelector("canvas")?.width > 1 && window.parent !== window) {
      window.parent.postMessage({type: "preview-ready", id: "star-pavilion"}, "*");
    }
  }));
})();`;

function writePreview(path, {title, styles, body, modules, license = ""}) {
  const runtime = [...modules, playback].join("\n;\n");
  if (/<\/script/i.test(runtime + fontLicense + license)) throw Error("Unexpected inline content");
  const digest = createHash("sha256").update(runtime).digest("base64");
  const html = `<!doctype html>
<html lang="en" data-page="home">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${digest}'; style-src 'unsafe-inline'; img-src data:; font-src data:; base-uri 'none'; form-action 'none'">
<title>Star Pavilion · ${title}</title>
<style>
  @font-face {font-family: Cormorant;src: url(data:font/woff2;base64,${asset("cormorant.woff2")}) format("woff2")}
  .utilities,.utilities span,.bar,.bar span {display:flex;align-items:center}
  .utilities span {gap:.38em}
  .utilities svg {width:1.23em;fill:none;stroke:currentColor;stroke-width:1.35}
  .utilities .wave {width:1.5em}
  .locale {font: .86em Georgia,serif}
  .locale small {opacity:.72}
  .bar {position:absolute;right:2.8%;bottom:2.3%;z-index:4;gap:.93vw}
  .bar span {justify-content:center;background:#100c09ac;color:#ffecc6;width:2.43vw;aspect-ratio:1;border-radius:50%}
  .bar svg {width:1.365vw;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.6}
  .play,html[data-paused] .pause {display:none}
  html[data-paused] .play {display:block}
${styles}
</style>
</head>
<body>
${body}
<script type="text/plain" id="licenses">${fontLicense}
${license}</script>
<script>${runtime}</script>
</body>
</html>
`;
  mkdirSync(target, { recursive: true });
  writeFileSync(new URL(path, target), html);
}

// The host scales a 1440×810 desktop viewport. Keep the original lacquer
// plate, foil position and drawing modules, with the English labels above.
writePreview("index.html", {
  title: "Vermilion Night",
  styles: `
  body {margin:0;background:#070504;color:#fff1cf;font-family:Cormorant,Georgia,serif;overflow:hidden}
  .themeHero,.orreryStage,.plate,.orreryStage::after {position:absolute;inset:0}
  .printSheet {position:absolute;pointer-events:none}
  .plate {width:100%;height:100%}
  .printSheet::after {content:"";position:absolute;inset:0;background:linear-gradient(to right,#070504 var(--margin-start),transparent var(--margin-end));z-index:0}
  .orreryStage::after {content:"";background:linear-gradient(transparent 86%,#0503006e),radial-gradient(ellipse 38% 10% at 85% 0%,#0605038a,transparent);pointer-events:none}
  .cinnabar {position:absolute;left:41.208%;top:20.51%;width:45.45%;height:40.38%;z-index:1}
  .orreryHit {position:absolute;inset:0 0 0 30%;z-index:2;touch-action:pan-y pinch-zoom}
  h1 {position:absolute;margin:0;top:21vh;left:4%;width:23vw;font-size:min(5.6vw,11vh);line-height:1.02;font-weight:400;letter-spacing:-.02em}
  .utilities {position:absolute;right:2.3%;top:1.42%;gap:1.55vw;font-size:1.39vw;letter-spacing:.044em;min-height:42px;text-shadow:0 0 6px #000,0 1px 6px #080600}
  .readLinks,footer {display:flex;align-items:center}
  .readLinks {position:absolute;left:4.35%;top:64%;transform:translateY(-50%);font-size:min(2.45vw,4.4vh);line-height:1.35;letter-spacing:.02em}
  .readLinks::after {content:"";display:block;width:2.44em;height:.5em;margin-left:.43em;background:#f4ca78;clip-path:polygon(0 45%,86% 45%,74% 0,80% 0,100% 50%,80% 100%,74% 100%,86% 55%,0 55%)}
  footer {position:absolute;inset:auto 3.45% 1.45%;height:8.85%;justify-content:space-between;font-size:2.1vw;letter-spacing:.015em;text-shadow:0 1px 6px #050100}
  footer span {padding:0 .27em}
  .bar {bottom:13%}`,
  body: `<main class="themeHero">
  <div class="orreryStage">
    <div class="printSheet">
      <img class="plate" alt="" src="data:image/jpeg;base64,${asset("lacquer.jpg")}">
      <div class="cinnabar"></div>
    </div>
    <div class="orreryHit"></div>
  </div>
  <h1>Star Pavilion</h1>
  ${utilities}
  <div class="readLinks">Combined Reading</div>
  ${bar}
  <footer>${tools.map(([, name]) => `<span>${name}</span>`).join("")}</footer>
</main>`,
  modules: [
    "const GXEditions = { id: 'lacquer' };",
    source("scarlet.js"),
    source("prints.js"),
  ],
});

// Include only the desktop home portion of the original theme and embed the
// gear texture directly. The Three.js scene includes its own canvas fallback.
const themes = source("themes.css");
const start = themes.indexOf(":root{--landscape:");
const end = themes.indexOf(".homeAlmanac{--highlight:");
const instrument = source("orrery.js");
const desktop = source("nocturne.css").match(/@media\(min-width:1050px\) and \(orientation:landscape\)\{[\s\S]*?\n \}/)?.[0];
if (!desktop || start < 0 || end < start || !instrument.includes('"calibre.jpg"')) {
  throw Error("Review changes in the Onyx theme or texture loader before refreshing.");
}
const onyx = themes.slice(start, end).replace("url(onyx.jpg)", "none");
writePreview("onyx.html", {
  title: "Onyx · Celestial Orrery",
  license: source("three-LICENSE.txt"),
  styles: `
  * {box-sizing:border-box}
  body {margin:0;background:#000;overflow:hidden}
  button {padding:0;border:none;background:none;color:inherit;font:inherit}
  #siteHeader {z-index:5}
  .orreryView::after {content:"";position:absolute;inset:0;z-index:2;pointer-events:none}
  ${onyx}
}
${desktop}`,
  body: `<header id="siteHeader">
  <div class="frontHead">
    <button disabled class="wordmark"><span>Star Pavilion</span></button>
    ${utilities}
  </div>
</header>
<main class="themeHero">
  <div class="portals">
    ${tools.map(([id, label]) => `<div class="portal" data-act="go:${id}"><span class="portalName">${label}</span></div>`).join("\n    ")}
  </div>
  <div class="readLinks"><button disabled class="jointLink"><span>Combined Reading</span></button></div>
  <div class="orreryView">
    <div class="orreryStage"><div class="orreryHit"></div></div>
  </div>
</main>`,
  modules: [
    source("onyx-marks.js"),
    source("insignia.js"),
    `document.querySelector(".wordmark").insertAdjacentHTML("afterbegin", GXMarks.plate("brand"));
    document.querySelector(".jointLink").insertAdjacentHTML("afterbegin", GXMarks.orbit);
    for (const portal of document.querySelectorAll(".portal")) {
      portal.insertAdjacentHTML("afterbegin", GXMarks.plate(portal.dataset.act.slice(3)));
    }`,
    instrument.replace('"calibre.jpg"', `"data:image/jpeg;base64,${asset("calibre.jpg")}"`),
  ],
});
