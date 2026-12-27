import { createArmDrag } from "./armDrag.js";
import { ACESFilmicToneMapping, PCFSoftShadowMap, WebGLRenderer } from "three";
import { homeAngles, previewMotion } from "./homeMotion.js";
import { createOrbit } from "./orbit.js";
import { createLabRobot } from "./armRig.js";
import { loadArm } from "./xarm.js";
import { loadHand } from "./xhand.js";
import { roomLighting } from "./roomLighting.js";

const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

// Critically damped spring, integrated analytically for the current frame time.
// Smooth before converting cursor coordinates into joint rotations.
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
  roomUrl,
  controls,
  onStation,
  preview = false,
}) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const listeners = new AbortController();
  const { signal } = listeners;
  const mouse = { x: 0, y: 0, live: false };
  const sx = { x: 0, v: 0 };
  const sy = { x: 0, v: 0 };
  const joints = {
    angles: homeAngles.slice(),
    thumb: -1,
    index: -1,
    middle: -1,
    ring: -1,
    little: -1,
  };
  const speeds = { thumb: 16, index: 18, middle: 20, ring: 22, little: 24 };
  const springs = Object.fromEntries(
    Object.keys(speeds).map((k) => [k, { x: -1, v: 0 }]),
  );
  const arm = homeAngles.map((x) => ({ x, v: 0 }));
  let manual = null;
  let dragArm, contact, placed;
  let holdTimer,
    holding = false;
  function highlight(index) {
    world.highlight(index);
    schedule();
  }
  function setJoints(values) {
    if (values) {
      // A grip-only edit should keep the same view as the last direct drag.
      values.dragged = Boolean(
        placed || (manual?.dragged && values.angles === manual.angles),
      );
      placed = null;
    }
    manual = values;
    schedule();
  }
  let world, renderer, lighting, sizeObserver, visibilityObserver;
  let frame = 0;
  let previous = 0;
  let elapsed = 0;
  let playing = false;
  let visible = true;
  let lost = false;
  let heldPointer = null;
  let width = 0;
  let stacked = false;

  const orbit = createOrbit({
    schedule,
    reduced,
    onStation,
    moveTo(active, dragging) {
      stage.toggleAttribute("data-orbit", active);
      stage.toggleAttribute(
        "data-dragging",
        dragging || Boolean(contact?.moved),
      );
      if (pin.disabled !== (active || dragging))
        pin.disabled = active || dragging;
    },
  });
  const spin = { x: 0, v: 0 };

  function cleanup() {
    if (signal.aborted) return;
    listeners.abort();
    clearTimeout(holdTimer);
    controls.current = null;
    stage.removeAttribute("data-orbit");
    stage.removeAttribute("data-dragging");
    stage.removeAttribute("data-interactive");
    pin.disabled = false;
    cancelAnimationFrame(frame);
    sizeObserver?.disconnect();
    visibilityObserver?.disconnect();
    world?.dispose();
    lighting?.dispose();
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
    // The thumbnail needs neither a full-size canvas nor display-rate shadows.
    if (playing && previous && now - previous < 32) {
      schedule();
      return;
    }
    // A resize or context restore can redraw a paused preview. Keep both
    // the motion clock and every spring frozen at the last displayed pose.
    const paused = preview && !playing;
    const dt = paused
      ? 0
      : previous
        ? clamp((now - previous) / 1000, 0.002, 0.05)
        : 1 / 60;
    previous = now;
    if (playing) elapsed += dt;
    const demo = preview ? previewMotion(elapsed) : null;
    const rate = mouse.live ? 18 : 12.5;
    const x = demo?.x ?? smooth(sx, mouse.x, rate, dt);
    const y = demo?.y ?? smooth(sy, mouse.y, rate, dt);
    const { yaw, pitch, dragging } = orbit.update(dt);

    const instant = reduced.matches && !preview;
    const angle = instant
      ? yaw
      : smooth(spin, yaw, dragging ? 45 : 25, dt);
    if (angle !== yaw || spin.v) schedule();
    const goal = demo?.grip ?? (holding ? 1 : -1);
    // Give each digit its own damped drive. A power grip starts on the
    // little-finger side, then the thumb comes around the index.
    let moving = playing;
    for (const key in speeds) {
      const target = manual ? manual[key] : goal;
      const spring = springs[key];
      if (instant) {
        spring.x = target;
        spring.v = 0;
      } else smooth(spring, target, manual ? 24 : speeds[key], dt);
      joints[key] = spring.x;
      if (spring.v !== 0 || spring.x !== target) moving = true;
    }

    // While pressed, lock the current reach. Only direct drags can change it.
    const targetAngles =
      contact || holding
        ? world.robot.degrees
        : (manual?.angles ?? placed ?? world.motion.follow(x, y));
    for (let i = 0; i < arm.length; i++) {
      const spring = arm[i],
        target = targetAngles[i];
      if (instant || contact || holding) {
        spring.x = target;
        spring.v = 0;
      } else {
        // Limit the velocity of large slider jumps. A small follow adjustment
        // can settle quickly without snapping the entire arm through a turn.
        const span = i < 4 ? 24 : 33;
        const goal = clamp(target, spring.x - span, spring.x + span);
        smooth(spring, goal, manual ? 21 : 28, dt);
      }
      joints.angles[i] = spring.x;
      if (spring.x !== target || spring.v) moving = true;
    }
    joints.lockView = Boolean(contact || placed || manual?.dragged);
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
      if (!stacked) {
        // Follow the lower edge of the wrist housing, clear of the fingers.
        const dx = (clamp(marker.x - 1002, -7, 88) * width) / 1672;
        const dy = (clamp(marker.y - 353, -90, 108) * width) / 1672;
        pin.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
      } else {
        pin.style.removeProperty("transform");
      }
    } catch (error) {
      fallback(error);
      return;
    }

    if (!paused && (sx.v || sy.v || moving || x !== mouse.x || y !== mouse.y)) {
      schedule();
    } else if (!frame) {
      previous = 0;
    }
  }

  function release(event) {
    if (event && event.pointerId !== heldPointer) return;
    clearTimeout(holdTimer);
    holding = false;
    if (contact) {
      dragArm.end();
      contact = null;
    }
    orbit.release(event);
    heldPointer = null;
    schedule();
  }

  function relax() {
    release();
    placed = null;
    mouse.x = mouse.y = 0;
    mouse.live = false;
    plate.style.removeProperty("--x");
    plate.style.removeProperty("--y");
  }

  function follow(event) {
    if (heldPointer !== null) {
      if (event.pointerId !== heldPointer) return;
      if (contact) {
        if (
          !contact.moved &&
          Math.hypot(event.clientX - contact.x, event.clientY - contact.y) < 4
        )
          return;
        contact.moved = true;
        clearTimeout(holdTimer);
        dragArm.move(event);
        const angles = world.robot.degrees.slice();
        if (manual) {
          manual.angles = angles;
          manual.dragged = true;
          controls.current?.onDrag?.(angles);
        } else placed = angles;
        schedule();
      } else if (orbit.move(event)) {
        clearTimeout(holdTimer);
        holding = false;
      }
      return;
    }
    if (
      manual ||
      placed ||
      reduced.matches ||
      event.pointerType === "touch" ||
      event.target.closest("button,a,input,.lab-controls")
    )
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
    stacked = getComputedStyle(stage).getPropertyValue("--stacked").trim() === "1";
    // Match the same cover crop as the fallback image, independently of DPR.
    const density = Math.min(2, window.devicePixelRatio || 1);
    const desired = Math.max(width, (rect.height * 1672) / 941) * density;
    const pixels = Math.round(clamp(desired, 840, preview ? 1080 : 2560));
    if (canvas.width !== pixels)
      renderer.setSize(pixels, Math.round((pixels * 941) / 1672), false);
    schedule();
  }

  canvas.hidden = true;
  if (preview) {
    const effects = plate.querySelectorAll(".lab-lights, .lab-dust i");
    signal.addEventListener("abort", () => {
      for (const effect of effects)
        effect.style.removeProperty("animation-play-state");
    });
    const play = (active) => {
      playing = active;
      previous = 0;
      for (const effect of effects)
        effect.style.animationPlayState = active ? "running" : "paused";
      schedule();
    };
    play(!reduced.matches);
    reduced.addEventListener("change", () => play(!reduced.matches), { signal });
    window.addEventListener(
      "message",
      ({ source, origin, data }) => {
        if (
          source === window.parent &&
          origin === window.location.origin &&
          data?.type === "preview-playback" &&
          typeof data.playing === "boolean"
        )
          play(data.playing);
      },
      { signal },
    );
    // The dynamic import can finish after the parent iframe's load event.
    window.parent.postMessage(
      { type: "preview-playback-request", id: "portfolio" },
      window.location.origin,
    );
    window.addEventListener(
      "pagehide",
      (event) => {
        if (!event.persisted) cleanup();
      },
      { signal },
    );
  }
  stage.addEventListener("pointerenter", follow, { signal });
  stage.addEventListener("pointermove", follow, { signal, passive: true });
  stage.addEventListener(
    "pointerdown",
    (event) => {
      if (
        !dragArm ||
        heldPointer !== null ||
        event.button !== 0 ||
        !event.isPrimary ||
        event.target.closest("button,a,input,.lab-controls")
      )
        return;
      heldPointer = event.pointerId;
      stage.setPointerCapture(heldPointer);
      orbit.start(event, width);
      if (dragArm.start(event, canvas)) {
        contact = { x: event.clientX, y: event.clientY, moved: false };
      }
      // Give a direct drag priority. Holding still closes the fingers,
      // and the closed hand can then be carried to a new position.
      if (!manual)
        holdTimer = setTimeout(() => {
          holding = true;
          schedule();
        }, 180);
      schedule();
    },
    { signal },
  );
  window.addEventListener("pointerup", release, { signal });
  stage.addEventListener(
    "pointerleave",
    () => {
      if (heldPointer === null) relax();
    },
    { signal },
  );
  stage.addEventListener("lostpointercapture", release, { signal });
  stage.addEventListener("pointercancel", release, { signal });
  window.addEventListener("blur", relax, { signal });
  if (!preview) reduced.addEventListener("change", relax, { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) relax();
      else schedule();
    },
    { signal },
  );

  function updateLighting() {
    lighting?.dispose();
    lighting = roomLighting(renderer);
    world.scene.environment = lighting.texture;
  }

  // Decode detached images at their original dimensions. Using the responsive
  // DOM image directly can allocate a texture at its CSS width instead.
  async function initialize() {
    const room = new Image();
    room.src = roomUrl;
    const [armData, handData] = await Promise.all([
      loadArm(signal),
      loadHand("right", signal),
      room.decode(),
    ]);
    if (signal.aborted) return;

    renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "low-power",
      preserveDrawingBuffer: true,
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.89;
    world = createLabRobot(room, armData, handData);
    // Keep the reach on the model side of the hero, clear of the page copy.
    dragArm = createArmDrag(
      world.robot,
      world.camera,
      armData,
      world.motion,
      -0.19,
    );
    updateLighting();
    stage.setAttribute("data-interactive", "");
    const api = {
      ...orbit,
      reset() {
        relax();
        orbit.reset();
      },
      angles: () => world.robot.degrees.slice(),
      setJoints,
      highlight,
      limitAngle: world.motion.limitAngle,
    };
    controls.current = api;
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
        updateLighting();
        controls.current = api;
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
