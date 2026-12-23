import { createArmDrag } from "./armDrag.js";
import { useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping,
  MathUtils,
  PCFSoftShadowMap,
  Spherical,
  WebGLRenderer,
} from "three";
import { roomLighting } from "./roomLighting";
import { buildInspection } from "./inspectionRig";
import { loadArm } from "./xarm.js";
import { loadHand } from "./xhand.js";

export default function Inspection() {
  const viewer = useRef(null);
  const controls = useRef(null);
  const drag = useRef(null);
  const [grip, setGrip] = useState(0);
  const [status, setStatus] = useState("loading");
  const unavailable = status === "unavailable";

  useEffect(() => {
    if (unavailable) return;
    const controller = new AbortController();
    const { signal } = controller;
    const area = viewer.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer, lighting, rig, resizeObserver, visibilityObserver;
    let frame = 0;
    let visible = true;

    function fail() {
      if (!signal.aborted) setStatus("unavailable");
    }

    function dispose() {
      controller.abort();
      visible = false;
      controls.current = null;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      visibilityObserver?.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      reduced.removeEventListener("change", schedule);
      rig?.dispose();
      lighting?.dispose();
      if (renderer) {
        renderer.domElement.removeEventListener("webglcontextlost", fail);
        renderer.domElement.remove();
        renderer.dispose();
        renderer.forceContextLoss();
      }
    }

    const initial = new Spherical(1, Math.PI / 2 - 0.17, -0.13);
    const orbit = initial.clone();
    let angle = 0;
    let tilt = 0;
    let fingers = 0;
    let target = 0;
    let previous = 0;

    function schedule() {
      if (visible && !document.hidden && !frame) {
        frame = requestAnimationFrame(draw);
      }
    }

    function draw(now) {
      frame = 0;
      if (!visible || document.hidden) return;
      const { camera, scene } = rig;
      const elapsed = Math.min(0.05, (now - previous) / 1000);
      const ease = reduced.matches ? 1 : 1 - Math.exp(-12 * elapsed);
      previous = now;
      orbit.theta += (initial.theta + angle - orbit.theta) * ease;
      orbit.phi += (initial.phi + tilt - orbit.phi) * ease;
      if (Math.abs(initial.theta + angle - orbit.theta) < 0.0001)
        orbit.theta = initial.theta + angle;
      if (Math.abs(initial.phi + tilt - orbit.phi) < 0.0001)
        orbit.phi = initial.phi + tilt;
      fingers += (target - fingers) * ease;
      rig.update(reduced.matches ? 0 : now / 1000, fingers, orbit);
      renderer.render(scene, camera);
      if (!reduced.matches) schedule();
    }

    function resize() {
      const { width, height } = area.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      rig.camera.aspect = width / height;
      rig.camera.updateProjectionMatrix();
      schedule();
    }

    async function initialize() {
      const [arm, hand] = await Promise.all([
        loadArm(signal),
        loadHand("right", signal),
      ]);
      if (signal.aborted) return;
      renderer = new WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.88;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = PCFSoftShadowMap;
      lighting = roomLighting(renderer);
      rig = buildInspection(arm, hand);
      rig.scene.environment = lighting.texture;
      const canvas = renderer.domElement;
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        "xArm 7 with a right XHAND 1. Drag the arm to move it, or the background to rotate.",
      );
      canvas.addEventListener("webglcontextlost", fail);
      area.append(canvas);
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(area);
      visibilityObserver = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        schedule();
      });
      visibilityObserver.observe(area);
      document.addEventListener("visibilitychange", schedule);
      reduced.addEventListener("change", schedule);
      const armDrag = createArmDrag(rig.robot, rig.camera, arm);
      controls.current = {
        start(event) {
          return armDrag.start(event, canvas);
        },
        move(event) {
          armDrag.move(event);
          schedule();
        },
        end: armDrag.end,
        reset() {
          armDrag.reset();
          rig.resetView();
          angle = tilt = target = 0;
          schedule();
        },
        turn(horizontal, vertical = 0) {
          angle += horizontal;
          tilt = MathUtils.clamp(tilt + vertical, -0.75, 0.095);
          schedule();
        },
        grip(value) {
          target = value / 100;
          schedule();
        },
      };
      resize();
      setStatus("ready");
    }

    initialize().catch(fail);
    return dispose;
  }, [unavailable]);

  function startDrag(event) {
    if (
      !controls.current ||
      drag.current ||
      !event.isPrimary ||
      event.button !== 0
    )
      return;
    drag.current = {
      arm: controls.current.start(event),
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const point = drag.current;
    if (!point || point.id !== event.pointerId) return;
    if (point.arm) return controls.current?.move(event);
    controls.current?.turn(
      ((point.x - event.clientX) * 5.6) / event.currentTarget.clientWidth,
      ((point.y - event.clientY) * 2.4) / event.currentTarget.clientHeight,
    );
    point.x = event.clientX;
    point.y = event.clientY;
  }

  return (
    <div className="lab-simulator">
      <div
        className="lab-interact"
        ref={viewer}
        onPointerDown={startDrag}
        onPointerMove={move}
        onLostPointerCapture={(event) => {
          if (drag.current?.id !== event.pointerId) return;
          controls.current?.end();
          drag.current = null;
        }}
      >
        {status !== "ready" && (
          <p className="lab-loader" role="status">
            {unavailable
              ? "3D view unavailable. Open the research page to read more."
              : "Loading model…"}
          </p>
        )}
      </div>
      <div className="lab-grip" hidden={status !== "ready"}>
        <button
          type="button"
          className="lab-rotate cursor-interaction"
          aria-label="Turn left"
          onClick={() => controls.current?.turn(-0.48)}
        >
          ↶
        </button>
        <span className="lab-drag">Drag arm to move</span>
        <button
          type="button"
          className="lab-rotate cursor-interaction"
          aria-label="Turn right"
          onClick={() => controls.current?.turn(0.48)}
        >
          ↷
        </button>
        <label>
          Grip
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={grip}
            aria-label="Hand grip"
            aria-valuetext={grip + "%"}
            onChange={(event) => {
              const value = event.target.valueAsNumber;
              controls.current?.grip(value);
              setGrip(value);
            }}
          />
        </label>
        <output aria-hidden="true">{grip}%</output>
        <button
          className="lab-rotate"
          type="button"
          aria-label="Reset arm pose"
          title="Reset arm pose"
          onClick={() => {
            controls.current?.reset();
            setGrip(0);
          }}
        >
          ⟲
        </button>
      </div>
    </div>
  );
}
