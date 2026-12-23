import { WebGLRenderer } from "three";
import { createOrbit } from "./orbit.js";
import { createLabRobot } from "./armRig.js";

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// Critically damped spring, integrated analytically for the current frame time.
// Smooth the target first so the IK solution keeps both links rigid.
function smooth(state, goal, rate, dt) {
  const offset = state.x - goal;
  const velocity = state.v + rate * offset;
  const decay = Math.exp(-rate * dt);
  state.x = goal + (offset + velocity * dt) * decay;
  state.v = (state.v - rate * velocity * dt) * decay;
  if (Math.abs(goal - state.x) < 0.0003 && Math.abs(state.v) < 0.005) {
    state.x = goal;
    state.v = 0;
  }
  return state.x;
}

export function trackArm({
  stage,
  plate,
  canvas,
  pin,
  sourceUrl,
  roomUrl,
  controls,
  onStation,
}) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listeners = new AbortController();
  const { signal } = listeners;
  const mouse = { x: 0, y: 0, live: false };
  const sx = { x: 0, v: 0 };
  const sy = { x: 0, v: 0 };
  const joints = {
    shoulder: 0,
    elbow: 0,
    wrist: 0,
    thumb: 0,
    index: 0,
    middle: 0,
    ring: 0,
    little: 0,
  };
  const springs = Object.fromEntries(
    Object.keys(joints).map((k) => [k, { x: 0, v: 0 }]),
  );
  const speeds = { thumb: 16, index: 18, middle: 20, ring: 22, little: 24 };
  let manual = null;
  let pressedAt = 0;
  let turning = false;
  function setJoints(values) {
    manual = values;
    relax();
  }
  let world, renderer, sizeObserver, visibilityObserver;
  let frame = 0;
  let previous = 0;
  let visible = true;
  let lost = false;
  let heldPointer = null;
  let width = 0;

  const orbit = createOrbit({
    schedule,
    reduced,
    onStation,
    moveTo(active, dragging) {
      stage.toggleAttribute("data-orbit", active);
      stage.toggleAttribute("data-dragging", dragging);
      if (pin.disabled !== (active || dragging))
        pin.disabled = active || dragging;
    },
  });
  const spin = { x: 0, v: 0 };

  function cleanup() {
    if (signal.aborted) return;
    listeners.abort();
    controls.current = null;
    stage.removeAttribute("data-orbit");
    stage.removeAttribute("data-dragging");
    stage.removeAttribute("data-interactive");
    pin.disabled = false;
    cancelAnimationFrame(frame);
    sizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    world?.dispose();
    renderer?.dispose();
    canvas.hidden = true;
    pin.style.removeProperty("transform");
    plate.style.removeProperty("--hub");
    plate.style.removeProperty("--x");
    plate.style.removeProperty("--y");
  }

  function fallback(error) {
    if (signal.aborted) return;
    cleanup();
    console.warn("Showing the static robot artwork.", error.message);
  }

  function schedule() {
    if (
      frame ||
      !renderer ||
      signal.aborted ||
      !visible ||
      lost ||
      document.hidden
    )
      return;
    frame = requestAnimationFrame(step);
  }

  function step(now) {
    frame = 0;
    if (signal.aborted || !visible || lost || document.hidden) return;
    const dt = previous ? clamp((now - previous) / 1000, 0.002, 0.05) : 1 / 60;
    previous = now;
    const rate = mouse.live ? 18 : 12.5;
    const x = smooth(sx, mouse.x, rate, dt);
    const y = smooth(sy, mouse.y, rate, dt);
    const { yaw, pitch, dragging } = orbit.update(dt);
    const holding = !manual && heldPointer !== null && !dragging;
    const angle = reduced.matches
      ? yaw
      : smooth(spin, yaw, dragging ? 45 : 25, dt);
    if (angle !== yaw || spin.v) schedule();
    const goal = holding ? 1 : clamp(-0.39 * x - 0.33 * y, -1, 0.56);
    // Give each digit its own damped drive. A power grip starts on the
    // little-finger side, then the thumb comes around the index.
    let moving = false;
    for (const key in joints) {
      const target = manual ? manual[key] : speeds[key] ? goal : 0;
      const spring = springs[key];
      if (reduced.matches) {
        spring.x = target;
        spring.v = 0;
      } else smooth(spring, target, manual ? 24 : speeds[key] || 18, dt);
      joints[key] = spring.x;
      if (spring.v !== 0 || spring.x !== target) moving = true;
    }

    try {
      const marker = world.pose(x, y, joints.middle, angle, pitch, joints);
      renderer.render(world.scene, world.camera);
      // Keep the glow on the fixed-height bearing as the stage revolves.
      plate.style.setProperty(
        "--hub",
        ((100 * marker.hub) / 1672).toFixed(2) + "%",
      );
      canvas.hidden = false;
      // On phones the label sits below the hand at a fixed touch target.
      if (width > 680) {
        const dx =
          (clamp((marker.x - 972) * 0.49 + 26 * x, -32, 45) * width) / 1672;
        const dy = (clamp((marker.y - 363) * 0.37, -60, 78) * width) / 1672;
        pin.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
      } else {
        pin.style.removeProperty("transform");
      }
    } catch (error) {
      fallback(error);
      return;
    }

    if (sx.v || sy.v || moving || x !== mouse.x || y !== mouse.y) {
      schedule();
    } else if (!frame) {
      previous = 0;
    }
  }

  function relax() {
    orbit.release();
    heldPointer = null;
    mouse.x = mouse.y = 0;
    mouse.live = false;
    plate.style.removeProperty("--x");
    plate.style.removeProperty("--y");
    schedule();
  }

  function follow(event) {
    if (heldPointer !== null && event.pointerId !== heldPointer) return;
    // A quick drag orbits. After a hold, keep the grasp and let the
    // pointer steer the whole arm, including on touchscreens.
    if (
      heldPointer !== null &&
      (manual || turning || event.timeStamp - pressedAt < 210) &&
      orbit.move(event)
    ) {
      turning = true;
      mouse.x = mouse.y = 0;
      mouse.live = false;
      return;
    }
    if (manual || reduced.matches) return;
    if (event.pointerType === "touch" && event.pointerId !== heldPointer)
      return;
    const rect = plate.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    const tx = 2 * x - 1;
    const ty = 2 * y - 1;
    mouse.x = tx * (1.31 - 0.31 * tx * tx);
    mouse.y = ty * (1.22 - 0.22 * ty * ty);
    mouse.live = true;
    plate.style.setProperty("--x", `${x * 100}%`);
    plate.style.setProperty("--y", `${y * 100}%`);
    schedule();
  }

  function resize() {
    if (signal.aborted || lost || !renderer) return;
    const rect = plate.getBoundingClientRect();
    width = rect.width;
    // Match the same cover crop as the fallback image, independently of DPR.
    const density = Math.min(2, window.devicePixelRatio || 1);
    const desired = Math.max(width, (rect.height * 1672) / 941) * density;
    const pixels = Math.round(clamp(desired, 840, 2560));
    if (canvas.width !== pixels)
      renderer.setSize(pixels, Math.round((pixels * 941) / 1672), false);
    schedule();
  }

  canvas.hidden = true;
  stage.addEventListener("pointerenter", follow, { signal });
  stage.addEventListener("pointermove", follow, { signal, passive: true });
  stage.addEventListener(
    "pointerdown",
    (event) => {
      if (
        event.button !== 0 ||
        !event.isPrimary ||
        event.target.closest("button,a,input,.lab-controls")
      )
        return;
      heldPointer = event.pointerId;
      turning = false;
      pressedAt = event.timeStamp;
      stage.setPointerCapture(heldPointer);
      orbit.start(event, width);
      follow(event);
      schedule();
    },
    { signal },
  );
  window.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerId !== heldPointer) return;
      orbit.release(event);
      if (event.pointerType === "touch") return relax();
      heldPointer = null;
      schedule();
    },
    { signal },
  );
  stage.addEventListener(
    "pointerleave",
    () => {
      if (heldPointer === null) relax();
    },
    { signal },
  );
  stage.addEventListener(
    "lostpointercapture",
    (event) => {
      if (event.pointerId === heldPointer) relax();
    },
    { signal },
  );
  stage.addEventListener("pointercancel", relax, { signal });
  window.addEventListener("blur", relax, { signal });
  reduced.addEventListener("change", relax, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) relax();
      else schedule();
    },
    { signal },
  );

  // Decode detached images at their original dimensions. Using the responsive
  // DOM image directly can allocate a texture at its CSS width instead.
  async function initialize() {
    const source = new Image();
    const room = new Image();
    source.src = sourceUrl;
    room.src = roomUrl;
    await Promise.all([source.decode(), room.decode()]);
    if (signal.aborted) return;

    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "low-power",
      preserveDrawingBuffer: true,
    });
    world = createLabRobot(source, room);
    stage.setAttribute("data-interactive", "");
    controls.current = { ...orbit, setJoints };
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        lost = true;
        controls.current = null;
        stage.removeAttribute("data-interactive");
        stage.removeAttribute("data-dragging");
        stage.removeAttribute("data-orbit");
        pin.disabled = false;
        onStation(0);
        orbit.reset();
        canvas.hidden = true;
        relax();
      },
      { signal },
    );
    canvas.addEventListener(
      "webglcontextrestored",
      () => {
        lost = false;
        controls.current = { ...orbit, setJoints };
        stage.setAttribute("data-interactive", "");
        resize();
      },
      { signal },
    );
    visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule();
      else relax();
    });
    visibilityObserver.observe(stage);
    sizeObserver = new ResizeObserver(resize);
    sizeObserver.observe(plate);
    resize();
  }

  initialize().catch(fallback);
  return cleanup;
}
