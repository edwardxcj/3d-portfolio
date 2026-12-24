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
