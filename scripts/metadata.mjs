import { metadata, pages } from "../src/seo.js";

const escapeHtml = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll('"', "&quot;");

export function pageHtml(template, pathname) {
  const { title, canonical, tags } = metadata(pathname);
  const head = [
    `<title>${escapeHtml(title)}</title>`,
    `<link rel="canonical" href="${canonical}" />`,
    ...Object.entries(tags).map(([key, value]) => {
      const attr = key.startsWith("og:") ? "property" : "name";
      return `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`;
    }),
  ];
  return template.replace("<!-- route metadata -->", head.join("\n    "));
}

// Social crawlers read the initial HTML, before React Router has mounted.
export default function pageMetadata() {
  return {
    name: "portfolio-page-metadata",
    enforce: "post",
    transformIndexHtml(html, ctx) {
      if (ctx.server) {
        const path = new URL(ctx.originalUrl || ctx.path, "http://localhost").pathname;
        return pageHtml(html, path);
      }
    },
    generateBundle(_, bundle) {
      const index = bundle["index.html"];
      const template = index.source;
      if (!template.includes("<!-- route metadata -->")) {
        this.error("Missing route metadata placeholder in index.html");
      }
      const urls = [];
      for (const [path, page] of Object.entries(pages)) {
        const source = pageHtml(template, path);
        if (path === "/") index.source = source;
        else this.emitFile({ type: "asset", fileName: path.slice(1) + ".html", source });
        if (!page.hidden) urls.push(`  <url><loc>${metadata(path).canonical}</loc></url>`);
      }
      this.emitFile({
        type: "asset",
        fileName: "sitemap.xml",
        source: [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls,
          "</urlset>",
          "",
        ].join("\n"),
      });
    },
  };
}
