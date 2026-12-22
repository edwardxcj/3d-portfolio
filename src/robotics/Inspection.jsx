import { useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping,
  MathUtils,
  PCFSoftShadowMap,
  PMREMGenerator,
  Spherical,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildInspection } from "./inspectionRig";

function roomLighting(renderer) {
  const room = new RoomEnvironment(renderer);
  const generator = new PMREMGenerator(renderer);
  try {
    return generator.fromScene(room, 0.04);
  } finally {
    generator.dispose();
    room.dispose();
  }
}

export default function Inspection() {
  const viewer = useRef(null);
  const controls = useRef(null);
  const drag = useRef(null);
  const [grip, setGrip] = useState(0);
  const [status, setStatus] = useState("loading");
  const unavailable = status === "unavailable";

  useEffect(() => {
    if (unavailable) return;
    const area = viewer.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer, lighting, rig, resizeObserver, visibilityObserver;
    let frame = 0;
    let visible = true;

    function fail() {
      setStatus("unavailable");
    }

    function dispose() {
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

    let orbit, initial;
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
      const { camera, focus, scene } = rig;
      const elapsed = Math.min(0.05, (now - previous) / 1000);
      const ease = reduced.matches ? 1 : 1 - Math.exp(-12 * elapsed);
      previous = now;
      orbit.theta += (initial.theta + angle - orbit.theta) * ease;
      orbit.phi += (initial.phi + tilt - orbit.phi) * ease;
      orbit.radius = initial.radius * (1 + 0.045 * (1 - Math.cos(angle)));
      camera.position.setFromSpherical(orbit).add(focus);
      camera.lookAt(focus);
      fingers += (target - fingers) * ease;
      rig.update(reduced.matches ? 0 : now / 1000, fingers);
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

    try {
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
      rig = buildInspection();
      rig.scene.environment = lighting.texture;
      initial = new Spherical().setFromVector3(
        rig.camera.position.clone().sub(rig.focus),
      );
      initial.theta += 0.39;
      orbit = initial.clone();
      const canvas = renderer.domElement;
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        "3D model of a robotic arm and articulated hand",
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
      controls.current = {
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
    } catch {
      fail();
    }

    return dispose;
  }, [unavailable]);

  function startDrag(event) {
    if (!controls.current || drag.current || event.button !== 0) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const point = drag.current;
    if (!point || point.id !== event.pointerId) return;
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
        onLostPointerCapture={() => {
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
        <span className="lab-drag">Drag to rotate</span>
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
      </div>
    </div>
  );
}
