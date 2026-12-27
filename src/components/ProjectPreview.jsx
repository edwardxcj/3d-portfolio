import PropTypes from "prop-types";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { observePreview, portfolioFrame, previewMessage, requestedViews, viewMessage } from "./previewFrame";
import jobwinStill from "../assets/projects/jobwin-preview.svg";
import vermilionStill from "../assets/projects/vermilion-night-preview.svg";
import onyxStill from "../assets/projects/star-pavilion-preview.svg";
import homeStill from "../assets/lab/rest.webp";
import "./ProjectPreview.css";

const cycleMs = 6000;
const reduceMotion = "(prefers-reduced-motion: reduce)";

// Only the isolated preview build uses the two local companion apps.
// The click targets and labels always point at the public websites.
function viewSource(id, path, siteUrl) {
  if (import.meta.env.MODE === "preview" && location.origin === "http://127.0.0.1:4321") {
    if (id === "crwn") return new URL(path, "http://127.0.0.1:4332").href;
    if (id === "zeronet") return new URL(path, "http://127.0.0.1:4331").href;
  }
  return new URL(path, siteUrl).href;
}

// Keep the original desktop layout inside each miniature window.
function useViewport(container, width, preload) {
  const [scale, setScale] = useState(0);
  useEffect(() => observePreview(container.current, width, preload, setScale),
    [container, width, preload]);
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
  const viewFrames = useRef([]);
  const scale = useViewport(viewport, width, preview.preload);
  const source = embed ? portfolioFrame(siteUrl, embed, window.location.origin) : scene;
  const restricted = embed && !source;
  // A local preview is not an authorised frame parent. Use a labelled,
  // clickable still there. The live site keeps its verified iframe.
  const poster = views ? `/share/${id}.jpg` : scene ? homeStill : id === "jobwin" ? jobwinStill :
    embed?.includes("edition=lacquer") ? vermilionStill : onyxStill;
  const active = scale > 0 && !restricted;
  const [playing, setPlaying] = usePlayback();
  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const sources = views ? requestedViews(views, index, loaded).map(path =>
    viewSource(id, path, siteUrl)) : [source];
  const ready = loaded.includes(index);
  const singlePage = views?.length === 1;
  const canSwitch = views?.length > 1 && ready;
  const visibleIndex = ready ? index : loaded[0];
  // Single-page previews may use a lightweight URL only inside the frame.
  const target = views?.length > 1
    ? new URL(views[visibleIndex ?? index], siteUrl).href : siteUrl;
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

  const requestedUrl = sources[index];
  useLayoutEffect(() => {
    if (!active || !views || ready || failed) return;
    const child = viewFrames.current[index]?.contentWindow;
    const url = new URL(requestedUrl);
    function receive(event) {
      const state = viewMessage(event, child, url, id);
      if (state === "ready") setLoaded(list => list.includes(index) ? list : [...list, index]);
      if (state === "failed") setFailed(true);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [active, attempt, failed, id, index, ready, requestedUrl, views]);

  useEffect(() => {
    if (!active) {
      setLoaded([]);
      setFailed(false);
      setIndex(0);
      return;
    }
    if (ready || failed) return;
    const timeout = window.setTimeout(() => setFailed(true), embed ? 30000 : 15000);
    return () => window.clearTimeout(timeout);
  }, [active, ready, attempt, embed, failed, index]);

  useEffect(() => {
    if (!active || !playing || !canSwitch) return;
    const timer = window.setTimeout(
      () => setIndex((index + 1) % views.length), cycleMs,
    );
    return () => window.clearTimeout(timer);
  }, [active, playing, canSwitch, index, views]);

  function retry() {
    setFailed(false);
    setLoaded([]);
    setIndex(0);
    setAttempt(n => n + 1);
  }

  const paused = !singlePage && !playing;
  const status = restricted ? "Preview" : failed ? "Offline" : !ready ? "Loading" : paused ? "Paused" : "Live";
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
        {(restricted || failed) ? (
          <img src={poster} alt="" width={width} height={height} loading="lazy" />
        ) : visibleIndex == null && (
          <div className="preview-wait" aria-hidden="true">{name}</div>
        )}
        {active && !failed && sources.map((url, i) => (
          <iframe
            key={attempt + url}
            ref={views ? node => { viewFrames.current[i] = node; } : frame}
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
            onLoad={views ? event => event.currentTarget.contentWindow?.postMessage(
              { type: "portfolio-preview-request", project: id }, new URL(url).origin,
            ) : undefined}
            className={i === visibleIndex ? "preview-show" : undefined}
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
          >
            {failed && views && <span className="preview-visit">Open site ↗</span>}
          </a>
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
    preload: PropTypes.bool,
    width: PropTypes.number.isRequired,
    height: PropTypes.number.isRequired,
  }).isRequired,
};
