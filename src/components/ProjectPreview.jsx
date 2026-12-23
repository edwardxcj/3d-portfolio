import PropTypes from "prop-types";
import { useEffect, useRef, useState } from "react";

export default function ProjectPreview({ name, preview }) {
  const container = useRef(null);
  const frame = useRef(null);
  const [scale, setScale] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const opensNewTab = !preview.siteUrl.startsWith("/");

  useEffect(() => {
    if (!preview.waitForScene) return;

    const handleSceneReady = (event) => {
      if (
        event.source === frame.current?.contentWindow &&
        event.origin === new URL(preview.url, window.location.href).origin &&
        event.data?.type === "portfolio-scene-ready"
      ) {
        setLoaded(true);
      }
    };

    window.addEventListener("message", handleSceneReady);
    return () => window.removeEventListener("message", handleSceneReady);
  }, [preview.url, preview.waitForScene]);

  useEffect(() => {
    // Only embed the app when the browser can isolate its cookies and storage.
    if (!preview.url || !("credentialless" in HTMLIFrameElement.prototype)) return;

    const observer = new ResizeObserver(([entry]) => {
      setScale(entry.contentRect.width / preview.width);
    });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [preview.url, preview.width]);

  return (
    <div
      ref={container}
      className="relative isolate overflow-hidden rounded-xl border border-slate-200 bg-slate-900"
    >
      <img
        src={preview.source}
        alt={preview.alt}
        width={preview.width}
        height={preview.height}
        className="block h-auto w-full"
        decoding="async"
      />
      {preview.url && scale > 0 && (
        <iframe
          ref={frame}
          src={preview.url}
          title={`${name} website preview`}
          width={preview.width}
          height={preview.height}
          sandbox="allow-scripts allow-same-origin"
          credentialless=""
          referrerPolicy="no-referrer"
          tabIndex={-1}
          aria-hidden="true"
          inert=""
          loading="lazy"
          onLoad={() => {
            if (!preview.waitForScene) setLoaded(true);
          }}
          className={`pointer-events-none absolute left-0 top-0 border-0 ${loaded ? "" : "invisible"}`}
          style={{ zoom: scale }}
        />
      )}
      <a
        href={preview.siteUrl}
        target={opensNewTab ? "_blank" : undefined}
        rel={opensNewTab ? "noopener noreferrer" : undefined}
        className="absolute inset-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
        aria-label={`Open ${name} ${opensNewTab ? "website (opens in a new tab)" : "homepage"}`}
      />
    </div>
  );
}

ProjectPreview.propTypes = {
  name: PropTypes.string.isRequired,
  preview: PropTypes.shape({
    url: PropTypes.string,
    siteUrl: PropTypes.string.isRequired,
    source: PropTypes.string.isRequired,
    alt: PropTypes.string.isRequired,
    width: PropTypes.number.isRequired,
    height: PropTypes.number.isRequired,
    waitForScene: PropTypes.bool,
  }).isRequired,
};
