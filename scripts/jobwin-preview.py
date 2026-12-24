"""Build a read-only JobWin tour from its trusted public SVG-map release.

Run python3 scripts/jobwin-preview.py /path/to/JobWinGlobal/dist/index.html
The matching dist/night/ assets must be present next to index.html.
Only the public map component runs. No accounts, saved state, API or form.
"""
import argparse
import base64
import hashlib
from html import escape
import json
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("page", type=Path)
parser.add_argument("--night", type=Path, help="override dist/night for a downloaded index.html")
args = parser.parse_args()
source = args.page.read_text(encoding="utf-8")
assets = args.night or args.page.parent / "night"
output = Path(__file__).resolve().parents[1] / "public/previews/jobwin/index.html"


def between(start, end):
    return source.split(start, 1)[1].split(end, 1)[0]


def data(name):
    return json.loads(between(f'id="data-{name}">', '</script>'))


def b64(blob):
    return base64.b64encode(blob).decode("ascii")


def photo(match):
    file = assets / match[1]
    content = file.read_bytes()
    if not hashlib.sha256(content).hexdigest().startswith(file.stem.split("-")[1]):
        raise ValueError(f"Use the matching JobWin build for {file.name}")
    return "url(data:image/webp;base64," + b64(content) + ")"


# Pull JobWin's own CSS by component, excluding its large unused night texture.
sheets = re.findall(r'<style[^>]*>(.*?)</style>', source, re.S)


def sheet(marker):
    for style in sheets:
        if marker in style:
            return style
    raise ValueError(f"JobWin layout changed. Check the styles for {marker}")


css = "\n".join([
    sheet(".home-hero,.path-card"), ".wb-home{" + between(".wb-home{", "}") + "}",
    sheet(".language-switch{"), sheet(".nwm-plane>svg"), sheet(".nj-rail{"),
    sheet(".theme-switch {"), sheet(".account-bar{display:flex;align-items:center;justify-content:"),
    sheet(".header-inner{grid-template-columns:auto minmax(0,1fr) auto;gap:"),
])
if re.search(r"@import|url\(", css):
    raise ValueError("Review new asset references before regenerating")
photos = re.findall(r'\.nwc-postcard\[data-place=[^{}]+{background-image:url\(/night/[^}]+}', source)
if len(photos) != 4:
    raise ValueError("The JobWin city cards changed")
css += re.sub(r'url\(/night/([a-z]+-[0-9a-f]+\.webp)\)', photo, "\n".join(photos))
css += """
html,body { margin:0; overflow:hidden; height:100%; pointer-events:none }
#jobs { position:absolute; top:74px; inset-inline:0; visibility:hidden; background:var(--surface) }
html.jobs #jobs { visibility:visible }
html.jobs #main { visibility:hidden }
.nj-list { overflow:hidden }
.nj-search { color:var(--subtle) }
.home-hero svg.art { max-width:none }
.home-hero .art g[stroke-linejoin=round] { transform-origin:center; animation:flight 4.2s ease-in-out infinite }
.home-hero .art use { animation:sparkle 2.4s ease-in-out infinite alternate }
.home-hero .art use:nth-child(even) { animation-delay:-1.2s }
.home-hero [stroke-dasharray] { animation:trail 1.2s linear infinite }
@keyframes flight { 50% { transform:translateY(-6px) rotate(-1.5deg) } }
@keyframes sparkle { to { opacity:.36 } }
@keyframes trail { to { stroke-dashoffset:-16 } }
html.jobs #jobs,html.returned:not(.jobs) #main { animation:reveal 300ms ease-out }
@keyframes reveal { from { opacity:.6 } to { opacity:1 } }
html.paused *, html.paused *::after, html.paused *::before,
html.jobs .home-hero *, html:not(.jobs) .nwm *, html:not(.jobs) .nwm *::after {
  animation-play-state:paused!important
}
"""
# The preview's controller owns reduced motion and pauses rather than removing
# animations so a deliberate Play can resume from the same frame.
css = re.sub(r"@media \(prefers-reduced-motion:reduce\)\s*\{.*?\n\}", "", css, flags=re.S)

paths = dict(re.findall(r'\b(\w+):\s*"([^"]+)"', between("const symbols = {", "};")))


def icon(key, size=18):
    return (f'<svg class="icon {key}" width="{size}" height="{size}" viewBox="0 0 24 24" '
            'fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" '
            f'stroke-linejoin="round"><path d="{paths[key]}"/></svg>')


def art(name):
    src = between(f'data-art="{name}">', '</script>')
    if name == "flight":
        svg = base64.b64decode(src.split(",")[1]).decode()
        if re.search(r'<script|on\w+=|href=(?!"#)|<foreignObject', svg, re.I):
            raise ValueError("Check new illustration content")
        # The preview uses JobWin's light theme even on dark-mode devices.
        svg = re.sub(r"<style>.*?</style>", "", svg, flags=re.S)
        return svg.replace("<svg ", '<svg class="art" preserveAspectRatio="xMaxYMid slice" ', 1)
    return f'<img class="art" alt="" src="{src}">'


header = '<header class="site-header">' + between('<header class="site-header">', '</header>') + '</header>'
for old, new in [
    ("首页", "Home"), ("外企求职", "Global firms"), ("中国企业", "Chinese firms"),
    ("全球职位", "Jobs"), ("简历中心", "Resume"), ("进度", "Progress"), ("我的", ""),
    ("Switch to English", "Switch to Chinese"), (">EN<", ">中文<"),
    ('data-route="home"', 'data-route="home" aria-current="page"'),
    ('aria-label="账号操作"></div>', 'aria-label="Account"><button class="account-login">Log in</button>'
     '<button class="account-register">Sign up</button></div>'),
    ('dark mode"></button>', 'dark mode">' + icon("moon") + '</button>'),
]:
    header = header.replace(old, new)


def card(market, glyph, category, heading, question_type):
    questions = [q for q in data(market)["questions"] if q["access"] == "free"]
    # JobWin's workbook and quick questions each provide one follow-up.
    lessons = len(data("workbook")) if market == "foreign" else 0
    follow_ups = lessons + sum(1 if q.get("kind") == "quick" else len(q["followUpsZh"]) for q in questions)
    families = len({q["roleFamily"] for q in questions})
    return f"""<a class="path-card {market}">{art(market)}
      <span class="path-type">{icon(glyph,20)}{category}</span>
      <h3>{heading}</h3><div class="path-stats"><span>{len(questions)+lessons} {question_type}</span>
      <span>{follow_ups} follow-ups</span></div>
      <div class="path-coverage">{families} career paths with answer guides</div>
      <div class="path-foot">Browse questions {icon("arrow",19)}</div></a>"""


def tool(name, glyph, title, detail):
    return f"""<a class="quick {name}"><span class="quick-icon">{icon(glyph,24)}</span>
        <div><h3>{title}</h3><span>{detail}</span></div>{icon("chevron")}</a>"""


home = f"""<main class="shell" id="main">
  <section class="home-hero">{art("flight")}
    <div class="hero-copy"><div class="hero-kicker">{icon("cap",21)}English &amp; Chinese interview practice</div>
    <h1>Interview <span>with confidence</span></h1>
    <p>Choose a role, practice your answers and refine your delivery.</p>
    <div class="button-row"><button class="primary start">Start practicing {icon("arrow",21)}</button>
    <a class="secondary wb-home">{icon("book")}Bilingual drills</a></div></div>
  </section>
  <section class="home-section"><div class="section-title"><h2>Choose a career path</h2>
    <a class="mini-link">{icon("bookmark",17)}Saved</a></div>
    <div class="path-grid">{card("foreign","globe","Bilingual practice","Global companies","bilingual questions")}
    {card("chinese","city","Interview practice","Chinese companies","interview questions")}</div>
  </section>
  <section class="home-section tools"><div class="section-title"><h2>Career tools</h2>
    <a class="mini-link">{icon("bag",17)}My applications</a></div>
    <div class="quick-grid">{tool("english","voice","Interview English","Practice interview questions and answers")}
    {tool("resume","note","Resume center","Build and export a PDF or Word resume")}
    {tool("recruitment","compass","Global jobs","Explore jobs and track applications")}</div>
  </section></main>"""

# Only pick public job titles, employer names and the four map cities.
groups = data("positions")["groups"]
companies = {
    "anthropic":"Anthropic", "airbnb":"Airbnb", "figma":"Figma", "cloudflare":"Cloudflare",
    "stripe":"Stripe", "riotgames":"Riot Games", "flexport":"Flexport", "adyen":"Adyen",
    "mongodb":"MongoDB", "reddit":"Reddit", "gitlab":"GitLab", "databricks":"Databricks",
    "asana":"Asana", "coinbase":"Coinbase", "datadog":"Datadog", "hasbro":"Hasbro",
}


def samples(city):
    cards = []
    for token, company in companies.items():
        title = next((row[1] for row in groups.get(token, []) if city in row[2]
                      and row[1].isascii() and len(row[1]) <= 50 and "@" not in row[1]), None)
        if not title:
            continue
        cards.append(f"""<article class="nj-card"><div class="nj-open">
          <span class="nj-mark" data-company="{token}">{company[0]}</span>
          <span class="nj-content"><strong>{escape(title)}</strong>
          <span class="nj-meta">{company} · {city}</span></span></div>
          <span class="nj-fav">{icon("bookmark",21)}</span></article>""")
        if len(cards) == 5:
            break
    if not cards:
        raise ValueError(f"Missing sample jobs for {city}")
    return f'<template data-city="{city}">{"".join(cards)}</template>'


jobs = f"""<div id="jobs" class="atlas-page is-night"><div class="nj">
<section class="nj-rail"><div class="nj-top"><div class="nj-title"><h1>Global jobs</h1>
  <details class="nj-menu"><summary>More {icon("chevron",15)}</summary></details></div>
  <div class="nj-search">{icon("search",22)}Search jobs or companies</div>
  <div class="nj-filters"><span class="nj-pick">City {icon("chevron",16)}</span>
    <span class="nj-pick">Role {icon("chevron",16)}</span><span class="nj-pick">Work mode {icon("chevron",16)}</span></div>
  <div class="nj-tags"><span class="nj-tag"><span id="city"></span>{icon("close",14)}</span></div>
  <div class="nj-tabs"><button class="nj-tab" aria-pressed="true">Explore</button>
    <button class="nj-tab">Saved</button><span class="nj-count">Sample jobs</span></div></div>
  <div class="nj-list"></div><div class="nj-foot"><button class="primary">Match my resume {icon("upRight",21)}</button></div>
</section></div></div>
{"".join(samples(city) for city in ("Tokyo","London","Singapore","Shanghai"))}"""

start = "const {nightMap} = (() => {"
end = "return {nightMap};})();"
component = start + between(start, end) + end
if re.search(r"fetch\(|XMLHttpRequest|\.cookie|Storage|/api/|https:|</script>", component):
    raise ValueError("Review new dependencies of the map component")
world = [{key: region[key] for key in ("id","d","x","y")} for region in data("world")]
script = component + "\nconst world = " + json.dumps(world, separators=(",", ":")).replace("<", "\\u003c") + ";\n" + """
const root = document.documentElement;
const map = nightMap({world});
document.querySelector('.nj').append(map);
map.reset();
const cities = [...document.querySelectorAll('template[data-city]')];
function show(index) {
  const home = index < 0;
  if (home) root.classList.add("returned");
  root.classList.toggle("jobs", !home);
  document.querySelector('.site-nav [aria-current]')?.removeAttribute('aria-current');
  const route = home ? 'home' : 'recruitment';
  document.querySelector('[data-route="' + route + '"]').setAttribute('aria-current','page');
  if (!home) {
    const view = cities[index];
    document.querySelector('#city').textContent = view.dataset.city;
    document.querySelector('.nj-list').replaceChildren(view.content.cloneNode(true));
    map.select(view.dataset.city);
  }
}
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let index = -1, remaining = 4200, scheduledAt, timer;
function sync() {
  const active = playing && !document.hidden;
  root.classList.toggle('paused', !active);
  if (timer !== undefined) {
    remaining = Math.max(0, remaining - (performance.now() - scheduledAt));
    clearTimeout(timer);
    timer = undefined;
  }
  if (!active) return;
  scheduledAt = performance.now();
  timer = setTimeout(() => {
    timer = undefined;
    index = index === cities.length - 1 ? -1 : index + 1;
    show(index);
    remaining = index === -1 ? 4200 : 2600;
    sync();
  }, remaining);
}
window.addEventListener("message", e => {
  if (e.source === parent && e.data?.type === 'preview-playback' && typeof e.data.playing === 'boolean') {
    playing = e.data.playing;
    sync();
  }
});
document.addEventListener('visibilitychange',sync);
sync();
window.addEventListener("load", () => {
  window.parent.postMessage({type:'preview-ready', id:'jobwin'},'*');
});
"""
digest = b64(hashlib.sha256(script.encode()).digest())
page = f"""<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-{digest}'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex"><title>JobWin · Interview practice and sample jobs</title>
<style>{css}</style></head>
<body inert>{header}{home}{jobs}<script>{script}</script></body></html>
"""
output.parent.mkdir(exist_ok=True, parents=True)
output.write_text(page, encoding="utf-8")
print(f"{output.name}: {output.stat().st_size:,} bytes")
