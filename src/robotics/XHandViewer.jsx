import { useEffect, useRef, useState } from "react";
import { canRotate, touchSwipe, whenArmVisible } from "./modelInteraction";
import TouchGuide from "./TouchGuide";
import "./xhand.css";

export default function XHandViewer() {
  const canvas = useRef(null),
    scene = useRef(null),
    drag = useRef(null);
  const [side, setSide] = useState("right");
  const [requestedSide, requestSide] = useState("right");
  const [swapFailed, setSwapFailed] = useState(false);
  const [closeUp, setCloseUp] = useState(false);
  const [free, setFree] = useState(false);
  const [poster, setPoster] = useState(null);
  const [pose, setPose] = useState("Open");
  const [playing, setPlaying] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [status, setStatus] = useState("idle");
  const ready = status === "ready";
  const fail = status === "failed";
  const instructions = closeUp
    ? "Drag to rotate the hand view."
    : "Drag the arm to move it. Drag the background to rotate.";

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
      const [{ mountArmViewer }, { loadArm }, { loadHand }] = await Promise.all(
        [import("./armViewer.js"), import("./xarm.js"), import("./xhand.js")],
      );
      if (signal.aborted) return;
      const [armData, data] = await Promise.all([
        loadArm(signal),
        loadHand("right", signal),
      ]);
      if (signal.aborted) return;
      scene.current = mountArmViewer(
        canvas.current,
        armData,
        data,
        "Open",
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        setPose,
        fallback,
      );
      setStatus("ready");
    }
    const stop = whenArmVisible(canvas.current, () => {
      setStatus("loading");
      // The still and the lab backdrop can render while WebGL initialises.
      import("./armPoster").then(images => {
        if (!signal.aborted) setPoster(images);
      }).catch(() => {}); // A missing decoration must not disable the viewer.
      start().catch(fallback);
    });
    return () => {
      stop();
      abort.abort();
      scene.current?.dispose();
      scene.current = null;
      drag.current = null;
    };
  }, []);

  useEffect(() => {
    if (!ready || side === requestedSide) return;
    const abort = new AbortController();
    async function swap() {
      const { loadHand } = await import("./xhand.js");
      const model = await loadHand(requestedSide, abort.signal);
      if (abort.signal.aborted || !scene.current) return;
      scene.current.swapHand(model);
      setSide(requestedSide);
    }
    swap().catch(() => {
      if (!abort.signal.aborted) {
        setSwapFailed(true);
        requestSide(side);
      }
    });
    return () => abort.abort();
  }, [ready, requestedSide, side]);

  useEffect(() => {
    if (ready) scene.current?.focusHand(closeUp);
  }, [ready, closeUp]);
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
  return (
    <section
      className="xhand-viewer"
      style={poster ? { "--lab-room": "url(" + poster.room + ")" } : undefined}
      aria-label="Interactive xArm 7 with RobotEra XHAND 1"
    >
      <div className="xhand-meta">
        <span>
          xArm 7 <span>+</span> XHAND 1
        </span>
        <button
          type="button"
          className="xhand-reset"
          aria-label="Reset arm and view"
          title="Reset arm and view"
          hidden={!ready}
          onClick={() => {
            scene.current?.reset();
            setCloseUp(false);
            setFree(false);
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            aria-hidden="true"
          >
            <path d="M2 2v5h5M2 7a6 6 0 1 1 1 4.5" />
          </svg>
        </button>
        <div
          role="group"
          aria-label="Hand side"
          aria-busy={requestedSide !== side}
          hidden={fail}
        >
          {["left", "right"].map((name) => (
            <button
              type="button"
              key={name}
              aria-pressed={side === name}
              disabled={!ready}
              onClick={() => {
                setSwapFailed(false);
                requestSide(name);
              }}
            >
              {name === "right" ? "Right" : "Left"}
            </button>
          ))}
        </div>
      </div>
      <div className="xhand-stage">
        {swapFailed && (
          <p className="xhand-error" role="status">
            Hand unavailable. Select a side to retry.
          </p>
        )}
        {!ready && poster && (
          <img src={poster.still} alt="xArm 7 with an XHAND 1 mounted on its wrist" />
        )}
        <canvas
          ref={canvas}
          data-touch-mode={free ? "free" : "scroll"}
          aria-hidden={!ready}
          aria-label={
            "xArm 7 with " +
            side +
            " XHAND 1. " +
            instructions +
            " Use arrow keys to rotate."
          }
          tabIndex={ready ? 0 : -1}
          role="img"
          title={instructions}
          onKeyDown={key}
          onPointerDown={(event) => {
            if (
              !ready ||
              drag.current ||
              event.button !== 0 ||
              !event.isPrimary
            )
              return;
            const swipe = touchSwipe(event.currentTarget, event);
            if (!swipe) setPlaying(false);
            drag.current = {
              id: event.pointerId,
              x: event.clientX,
              y: event.clientY,
              swipe,
              arm: !swipe && scene.current?.startDrag(event),
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (!start || start.id !== event.pointerId || !canRotate(start.swipe, event))
              return;
            if (start.arm) {
              scene.current?.moveDrag(event);
              return;
            }
            const scale = 5 / event.currentTarget.clientWidth;
            turn(
              (start.x - event.clientX) * scale,
              start.swipe ? 0 : (event.clientY - start.y) * scale * 0.57,
            );
            start.x = event.clientX;
            start.y = event.clientY;
          }}
          onLostPointerCapture={(event) => {
            if (drag.current?.id !== event.pointerId) return;
            if (drag.current.arm) scene.current?.endDrag();
            drag.current = null;
          }}
        />
        {(status === "loading" || fail) && (
          <span className="sr-only" role="status">
            {fail
              ? "Showing a static robot preview"
              : "Loading xArm and XHAND 1…"}
          </span>
        )}
      </div>
      <div className="xhand-actions" aria-hidden={!ready}>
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
        <button
          type="button"
          className="xhand-focus"
          onClick={() => setCloseUp(!closeUp)}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.4"
            aria-hidden="true"
          >
            <path
              d={
                closeUp
                  ? "M2 6h4V2m4 0v4h4M2 10h4v4m4 0v-4h4"
                  : "M2 6V2h4m4 0h4v4M2 10v4h4m4 0h4v-4"
              }
            />
          </svg>
          {closeUp ? "Full arm" : "Hand view"}
        </button>
      </div>
      <TouchGuide
        active={free}
        setActive={setFree}
        target={canvas}
        label={closeUp ? "Free drag" : "Move arm"}
        hint={closeUp ? "Drag in any direction" : "Drag a joint to move"}
      />
    </section>
  );
}
