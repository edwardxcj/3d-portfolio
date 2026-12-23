import { useEffect, useRef, useState } from "react";
import still from "../assets/xhand/preview.webp";
import room from "../assets/lab/room.jpg";
import "./xhand.css";

export default function XHandViewer() {
  const canvas = useRef(null),
    scene = useRef(null),
    drag = useRef(null);
  const [side, setSide] = useState("right");
  const [pose, setPose] = useState("Open");
  const [playing, setPlaying] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [status, setStatus] = useState("loading");
  const ready = status === "ready";
  const fail = status === "failed";

  useEffect(() => {
    const abort = new AbortController();
    const { signal } = abort;
    const fallback = () => {
      if (!signal.aborted) {
        scene.current?.dispose();
        scene.current = null;
        setStatus("failed");
      }
    };
    async function start() {
      const { mountXHand, loadHand } = await import("./xhand.js");
      if (signal.aborted) return;
      const data = await loadHand(side, signal);
      if (signal.aborted) return;
      scene.current = mountXHand(
        canvas.current,
        data,
        "Open",
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        setPose,
        fallback,
      );
      setStatus("ready");
    }
    start().catch(fallback);
    return () => {
      abort.abort();
      scene.current?.dispose();
      scene.current = null;
      drag.current = null;
    };
  }, [side]);

  function choose(name) {
    scene.current?.choose(name);
    setPose(name);
    setPlaying(false);
  }
  function turn(x, y) {
    setPlaying(false);
    scene.current?.turn(x, y);
  }
  function key(event) {
    const keys = {
      ArrowRight: [0.3, 0],
      ArrowLeft: [-0.3, 0],
      ArrowUp: [0, 0.2],
      ArrowDown: [0, -0.2],
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    turn(...keys[event.key]);
  }
  function changeSide(next) {
    if (next === side) return;
    setStatus("loading");
    setPose("Open");
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setSide(next);
  }
  return (
    <section
      className="xhand-viewer"
      style={{ "--lab-room": "url(" + room + ")" }}
      aria-label="Interactive RobotEra XHAND 1"
    >
      <div className="xhand-meta">
        <span>
          XHAND 1 <span>· 12 DoF</span>
        </span>
        <div role="group" aria-label="Hand side" hidden={fail}>
          {["left", "right"].map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={side === name}
              onClick={() => changeSide(name)}
            >
              {name === "right" ? "Right" : "Left"}
            </button>
          ))}
        </div>
      </div>
      <div className="xhand-stage">
        {!ready && (
          <img src={still} alt="RobotEra XHAND 1 with fingers extended" />
        )}
        <canvas
          ref={canvas}
          key={side}
          aria-hidden={!ready}
          aria-label={side + " XHAND 1. Drag or use arrow keys to rotate."}
          tabIndex={ready ? 0 : -1}
          role="img"
          onKeyDown={key}
          onPointerDown={(event) => {
            if (!ready || event.button !== 0 || !event.isPrimary) return;
            drag.current = [event.pointerId, event.clientX, event.clientY];
            event.currentTarget.setPointerCapture(event.pointerId);
            turn(0, 0);
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (!start || start[0] !== event.pointerId) return;
            const scale = 5 / event.currentTarget.clientWidth;
            turn(
              (start[1] - event.clientX) * scale,
              (event.clientY - start[2]) * scale * 0.57,
            );
            drag.current = [event.pointerId, event.clientX, event.clientY];
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
        />
        {!ready && (
          <span className="sr-only" role="status">
            {fail ? "Showing a static hand preview" : "Loading XHAND 1…"}
          </span>
        )}
      </div>
      <div className="xhand-actions" hidden={!ready}>
        <button
          type="button"
          aria-label={playing ? "Pause hand demo" : "Play hand demo"}
          onClick={() => {
            scene.current?.play(!playing);
            setPlaying(!playing);
          }}
        >
          <svg
            viewBox="0 0 16 16"
            width="14"
            height="14"
            aria-hidden="true"
            fill="currentColor"
          >
            <path
              d={playing ? "M3 2h3v12H3zm7 0h3v12h-3z" : "M3 1l11 7-11 7z"}
            />
          </svg>
        </button>
        {["Open", "Pinch", "Grip"].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={pose === name}
            onClick={() => choose(name)}
          >
            {name}
          </button>
        ))}
        <span aria-hidden="true">↔ Drag to rotate</span>
      </div>
    </section>
  );
}
