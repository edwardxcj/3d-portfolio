import PropTypes from "prop-types";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { portfolioFrame, previewMessage } from "./previewFrame";
import "./ProjectPreview.css";

const cycleMs = 6000;
const reduceMotion = "(prefers-reduced-motion: reduce)";

// Keep the original desktop layout inside each miniature window. Outside the
// viewport, release the browsing context, including WebGL and network activity.
function useViewport(container, width) {
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const element = container.current;
    let visible = false;
    let size = element.clientWidth;
    const update = () => setScale(visible && !document.hidden ? size / width : 0);
    const resize = new ResizeObserver(([entry]) => {
      size = entry.contentRect.width;
      update();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.08;
      update();
    }, { threshold: 0.08 });
    resize.observe(element);
    observer.observe(element);
    document.addEventListener("visibilitychange", update);
    return () => {
      resize.disconnect();
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [container, width]);
  return scale;
}

function usePlayback() {
  const [playing, setPlaying] = useState(() => !matchMedia(reduceMotion).matches);
  useEffect(() => {
    const preference = matchMedia(reduceMotion);
    const change = () => setPlaying(!preference.matches);
    preference.addEventListener("change", change);
    return () => preference.removeEventListener("change", change);
  }, []);
  return [playing, setPlaying];
}

export default function ProjectPreview({ id, name, preview, onHome }) {
  const { siteUrl, embed, scene, views, width, height } = preview;
  const viewport = useRef(null);
  const frame = useRef(null);
  const scale = useViewport(viewport, width);
  const source = embed ? portfolioFrame(siteUrl, embed, window.location.origin) : scene;
  const restricted = embed && !source;
  const active = scale > 0 && !restricted;
  const [playing, setPlaying] = usePlayback();
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sources = views ? views.map(path => new URL(path, siteUrl).href) : [source];
  const ready = loaded.includes(index);
  const singlePage = views?.length === 1;
  const canSwitch = views?.length > 1 && loaded.length === views.length;
  const target = views ? sources[index] : siteUrl;
  const website = new URL(target, window.location.href);

  // A frame load can also mean the browser blocked embedding. Wait for a
  // first-render message from this exact window before showing the preview.
  const origin = website.origin;
  useLayoutEffect(() => {
    if (!active || views) return;
    const send = () => frame.current?.contentWindow?.postMessage(
      { type: "preview-playback", playing }, origin,
    );
    function receive(event) {
      const message = previewMessage(event, frame.current?.contentWindow, origin, id, scene);
      if (message === "ready") {
        setLoaded([0]);
        setFailed(false);
      }
      if (message) send();
    }
    window.addEventListener("message", receive);
    if (ready) send();
    return () => window.removeEventListener("message", receive);
  }, [active, attempt, id, origin, playing, ready, scene, views]);

  useEffect(() => {
    if (!active) {
      setLoaded([]);
      setFailed(false);
      setIndex(0);
      return;
    }
    if (ready) return;
    const timeout = window.setTimeout(() => setFailed(true), embed ? 30000 : 15000);
    return () => window.clearTimeout(timeout);
  }, [active, ready, attempt, embed]);

  useEffect(() => {
    if (!active || !playing || !canSwitch) return;
    const timer = window.setTimeout(
      () => setIndex((index + 1) % views.length), cycleMs,
    );
    return () => window.clearTimeout(timer);
  }, [active, playing, canSwitch, index, views]);

  function markLoaded(i) {
    setLoaded(list => list.includes(i) ? list : [...list, i]);
    if (i === 0) setFailed(false);
  }

  function retry() {
    setFailed(false);
    setLoaded([]);
    setIndex(0);
    setAttempt(n => n + 1);
  }

  const paused = !singlePage && !playing;
  const status = restricted ? "Visit site" : failed ? "Offline" : !ready ? "Loading" : paused ? "Paused" : "Live";
  const toggle = failed ? "Retry" : playing ? "Pause" : "Play";
  const home = scene && onHome;
  return (
    <div className="live-view" role="group" aria-label={name + " preview"}>
      <div className="preview-caption">
        <span className="preview-state" data-state={status}>{status}</span>
        <span className="preview-address">
          {scene ? "changjianxiong.com" : website.hostname}
          {views && website.pathname !== "/" ? website.pathname : ""}
        </span>
        {!restricted && (!singlePage || failed) && <div className="preview-tools">
          {views && !failed && (
            <button
              type="button"
              aria-label={`Next page in ${name} preview`}
              title="Next page"
              disabled={!canSwitch}
              onClick={() => setIndex((index + 1) % views.length)}
            >
              <svg viewBox="0 0 18 18" aria-hidden="true">
                <path d="M4 4l5 5-5 5m6-10 5 5-5 5" />
              </svg>
            </button>
          )}
          <button
            type="button"
            aria-label={`${toggle} ${name} preview`}
            title={toggle + " preview"}
            onClick={failed ? retry : () => setPlaying(v => !v)}
          >
            <svg viewBox="0 0 18 18" aria-hidden="true">
              <path d={failed ? "M15 8a6 6 0 1 0-1 5M11 8h4V4" : playing
                ? "M6 4v10m6-10v10" : "M5 3.5 14 9l-9 5.5Z"} />
            </svg>
          </button>
        </div>}
      </div>
      <div
        className="preview-screen"
        ref={viewport}
        style={{ aspectRatio: width + " / " + height }}
      >
        {canSwitch && playing && (
          <span key={index} className="preview-progress" aria-hidden="true"
            style={{ animationDuration: cycleMs + "ms" }} />
        )}
        {!ready && <div className="preview-wait" aria-hidden="true">
          {failed || restricted ? "Open " + name + " ↗" : name}
        </div>}
        {active && sources.map((url, i) => (
          <iframe
            key={attempt + url}
            ref={views ? null : frame}
            title={`${name} website preview ${i + 1}`}
            src={url}
            width={width}
            height={height}
            sandbox={scene ? undefined : "allow-scripts allow-same-origin"}
            credentialless={scene ? undefined : ""}
            referrerPolicy="no-referrer"
            allow="autoplay 'none'; camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'"
            tabIndex={-1}
            aria-hidden="true"
            inert=""
            onLoad={views ? () => markLoaded(i) : undefined}
            className={ready && i === index ? "preview-show" : undefined}
            style={{ transform: "scale(" + scale + ")" }}
          />
        ))}
        {home ? (
          <button type="button" className="preview-open" onClick={onHome}
            aria-label="Return to the homepage" />
        ) : (
          <a
            className="preview-open"
            href={target}
            target={scene ? undefined : "_blank"}
            rel={scene ? undefined : "noopener noreferrer"}
            aria-label={`Open ${name} ${scene ? "homepage" : "website (opens in a new tab)"}`}
          />
        )}
      </div>
    </div>
  );
}

ProjectPreview.propTypes = {
  id: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  onHome: PropTypes.func,
  preview: PropTypes.shape({
    siteUrl: PropTypes.string.isRequired,
    embed: PropTypes.string,
    scene: PropTypes.string,
    views: PropTypes.arrayOf(PropTypes.string),
    width: PropTypes.number.isRequired,
    height: PropTypes.number.isRequired,
  }).isRequired,
};
