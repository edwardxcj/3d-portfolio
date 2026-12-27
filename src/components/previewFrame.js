// A feed can take several network requests to paint. Start it just before
// it scrolls into view and reuse the same frame on short trips away.
export function observePreview(element, width, preload, setScale) {
  const doc = element.ownerDocument;
  const win = doc.defaultView;
  let visible = false;
  let active = false;
  let release;
  let size = element.clientWidth;

  function unload() {
    release = undefined;
    active = false;
    setScale(0);
  }

  function update() {
    if (visible && !doc.hidden) {
      win.clearTimeout(release);
      release = undefined;
      active = true;
    } else if (active && release === undefined) {
      if (!preload) return unload();
      release = win.setTimeout(unload, 45_000);
    }
    if (active) setScale(size / width);
  }

  const resize = new win.ResizeObserver(([entry]) => {
    size = entry.contentRect.width;
    update();
  });
  // On a direct link, the previous project's iframe may still overlap
  // the viewport behind the sticky index. Only mount visible content.
  const inset = parseFloat(win.getComputedStyle(element).getPropertyValue("--index-bottom")) || 0;
  const top = -Math.ceil(inset) + "px";
  const observer = new win.IntersectionObserver(entries => {
    const entry = entries.at(-1);
    visible = entry.isIntersecting && entry.intersectionRatio >= 0.08;
    update();
  }, { threshold: 0.08, rootMargin: top + " 0px 0px" });
  resize.observe(element);
  observer.observe(element);
  doc.addEventListener("visibilitychange", update);

  let nearby;
  if (preload && !win.navigator.connection?.saveData &&
      !win.matchMedia("(prefers-reduced-data: reduce)").matches) {
    nearby = new win.IntersectionObserver(entries => {
      if (!entries.at(-1).isIntersecting || active || doc.hidden) return;
      // Start the release timer even if the user stops short of the card.
      active = true;
      update();
    }, { rootMargin: top + " 0px 480px" });
    nearby.observe(element);
  }

  return () => {
    win.clearTimeout(release);
    nearby?.disconnect();
    resize.disconnect();
    observer.disconnect();
    doc.removeEventListener("visibilitychange", update);
  };
}

// The public site's URL is also the click target. Only the framed document
// uses the read-only path, with the correct theme and parent for playback.
export function portfolioFrame(siteUrl, embed, parentOrigin) {
  const url = new URL(embed, siteUrl);
  if (url.origin !== new URL(siteUrl).origin || url.protocol !== "https:") {
    throw new Error("A live preview must use the project's own HTTPS origin");
  }
  if (parentOrigin === "https://www.changjianxiong.com") {
    url.searchParams.set("www", "1");
  } else if (parentOrigin !== "https://changjianxiong.com") {
    return null;
  }
  return url.href;
}

export function previewMessage(event, frame, origin, id, scene) {
  if (!frame || event.source !== frame || event.origin !== origin) return;
  const data = event.data;
  if (scene) {
    if (data?.type === "preview-playback-request") return "playback";
    if (data?.type === "portfolio-scene-ready") return "ready";
  } else if (data?.type === "preview-ready" && data.id === id) {
    return "ready";
  }
}

// A browser also fires "load" for error documents. Only accept the first
// paint confirmation for the requested view from its own frame.
export function viewMessage(event, frame, url, project) {
  if (!frame || event.source !== frame || event.origin !== url.origin) return;
  const data = event.data;
  if (data?.project !== project || typeof data.path !== "string" || !data.path.startsWith("/")) return;
  if (data.path.replace(/\/$/, "") !== url.pathname.replace(/\/$/, "")) return;
  if (data.type === "portfolio-preview-ready") return "ready";
  if (data.type === "portfolio-preview-error") return "failed";
}

// Mount the shop only on the first advance. Keep both pages available for
// subsequent transitions until the card leaves the viewport.
export function requestedViews(views, current, loaded) {
  return views.filter((_, i) => i === 0 || i === current || loaded.includes(i));
}
