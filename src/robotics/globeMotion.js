// Use just the math modules here. About doesn't need the WebGL renderer.
import { Quaternion } from "three/src/math/Quaternion.js";
import { Vector3 } from "three/src/math/Vector3.js";
import { canRotate, touchSwipe } from "./modelInteraction.js";

const right = new Vector3(1, 0, 0);
const up = new Vector3(0, 1, 0);
const front = new Vector3(0, 0, 1);
const home = new Quaternion()
  .setFromAxisAngle(front, 0.15)
  .multiply(new Quaternion().setFromAxisAngle(right, -Math.PI / 15));

export const globe = { x: 230, y: 239, radius: 184, size: 500, distance: 3.4 };
export const lens = Math.sqrt(globe.distance ** 2 - 1);

// Invert the same perspective projection used for the land. Extend the
// trackball smoothly past the rim instead of snapping at the silhouette.
function surface(event, rect, out) {
  const x =
    (((event.clientX - rect.left) * globe.size) / rect.width - globe.x) /
    globe.radius;
  const y =
    (globe.y - ((event.clientY - rect.top) * globe.size) / rect.height) /
    globe.radius;
  const r = Math.hypot(x, y);
  if (!r) return out.copy(front);
  const inner = Math.min(r, 0.86);
  const angle =
    Math.asin((inner * globe.distance) / Math.hypot(lens, inner)) -
    Math.atan(inner / lens) +
    1.56 * Math.log1p(r - inner);
  const scale = Math.sin(angle) / r;
  return out.set(x * scale, y * scale, Math.cos(angle));
}

export function createGlobeMotion(canvas, draw) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const orientation = home.clone();
  const turn = new Quaternion();
  const axis = new Vector3(),
    velocity = new Vector3();
  const from = new Vector3(),
    to = new Vector3();
  const listeners = new AbortController();
  const on = (target, type, handler) =>
    target.addEventListener(type, handler, { signal: listeners.signal });
  let drag,
    hovered = false,
    keyboard = false,
    visible = true;
  let phase = 0,
    resetting = false,
    previous = 0,
    frame = 0;
  let idleAt = performance.now() + 1800;

  function schedule() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    // A slowly spinning map needs fewer redraws than a live drag.
    const idle =
      !resetting &&
      !drag &&
      !reduced.matches &&
      velocity.length() <= 0.006 &&
      !hovered &&
      !keyboard;
    if (idle && previous && now - previous < 1000 / 32) {
      schedule();
      return;
    }
    const dt = previous
      ? Math.max(0, Math.min(0.05, (now - previous) / 1000))
      : 1 / 60;
    previous = now;
    if (resetting) {
      const ease = reduced.matches ? 1 : 1 - Math.exp(-10 * dt);
      orientation.slerp(home, ease);
      phase *= 1 - ease;
      if (orientation.angleTo(home) < 0.001 && Math.abs(phase) < 0.001) {
        orientation.copy(home);
        phase = 0;
        resetting = false;
      }
    } else if (!reduced.matches && !drag) {
      const speed = velocity.length();
      if (speed > 0.006) {
        const loss = Math.exp(-4.4 * dt);
        const angle = (speed * (1 - loss)) / 4.4;
        axis.copy(velocity).normalize();
        orientation.premultiply(turn.setFromAxisAngle(axis, angle)).normalize();
        phase += angle * axis.y;
        velocity.multiplyScalar(loss);
      } else if (!hovered && !keyboard && now > idleAt) {
        // Self-rotation follows the geographic axis, even after a polar drag.
        const angle = -0.038 * dt * Math.min(1, (now - idleAt) / 650);
        orientation.multiply(turn.setFromAxisAngle(up, angle)).normalize();
        phase += angle;
      }
    }
    draw();
    if (
      resetting ||
      (!reduced.matches &&
        !drag &&
        (velocity.length() > 0.006 || (!hovered && !keyboard)))
    )
      schedule();
    else previous = 0;
  }

  function start(event) {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    canvas.setPointerCapture(event.pointerId);
    surface(event, rect, from);
    drag = {
      id: event.pointerId,
      rect,
      time: event.timeStamp,
      swipe: touchSwipe(canvas, event),
    };
    canvas.dataset.dragging = "";
    velocity.set(0, 0, 0);
    keyboard = resetting = false;
  }

  function move(event) {
    if (!drag || event.pointerId !== drag.id) return;
    if (!canRotate(drag.swipe, event)) return;
    const point = drag.swipe
      ? { clientX: event.clientX, clientY: drag.swipe.y }
      : event;
    surface(point, drag.rect, to);
    turn.setFromUnitVectors(from, to);
    const sin = Math.hypot(turn.x, turn.y, turn.z);
    if (sin < 1e-7) return;
    orientation.premultiply(turn).normalize();
    const angle = 2 * Math.atan2(sin, turn.w);
    axis.set(turn.x, turn.y, turn.z).divideScalar(sin);
    phase += axis.y * angle;
    const dt = Math.max(0.004, (event.timeStamp - drag.time) / 1000);
    // Filter the last few pointer samples, independent of event frequency.
    velocity.lerp(
      axis.multiplyScalar(Math.min(4.5, angle / dt)),
      1 - Math.exp(-24 * dt),
    );
    from.copy(to);
    drag.time = event.timeStamp;
    schedule();
  }

  function end(event) {
    if (!drag || (event && drag.id !== event.pointerId)) return;
    if (event?.type === "pointerup") move(event);
    if (
      event?.type !== "pointerup" ||
      reduced.matches ||
      event.timeStamp - drag.time > 80
    )
      velocity.set(0, 0, 0);
    const { id } = drag;
    drag = null;
    delete canvas.dataset.dragging;
    if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    idleAt = performance.now() + 3500;
    schedule();
  }
  function reset() {
    end();
    velocity.set(0, 0, 0);
    phase = Math.atan2(Math.sin(phase), Math.cos(phase));
    resetting = true;
    idleAt = performance.now() + 3500;
    schedule();
  }
  function keydown(event) {
    if (drag || event.altKey || event.ctrlKey || event.metaKey) return;
    const sign = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[
      event.key
    ];
    if (!sign && event.key !== "Home") return;
    event.preventDefault();
    keyboard = true;
    if (!sign) return reset();
    resetting = false;
    velocity.set(0, 0, 0);
    const horizontal = event.key === "ArrowLeft" || event.key === "ArrowRight";
    const angle = (sign * Math.PI) / 12;
    orientation
      .premultiply(turn.setFromAxisAngle(horizontal ? up : right, angle))
      .normalize();
    if (horizontal) phase += angle;
    schedule();
  }
  function pause() {
    end();
    velocity.set(0, 0, 0);
    cancelAnimationFrame(frame);
    frame = previous = 0;
  }
  function refresh() {
    pause();
    schedule();
  }
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  });
  observer.observe(canvas);
  on(canvas, "pointerdown", start);
  on(canvas, "pointermove", move);
  on(canvas, "pointerup", end);
  on(canvas, "lostpointercapture", end);
  on(canvas, "pointercancel", end);
  on(canvas, "pointerenter", (event) => {
    hovered = event.pointerType !== "touch";
  });
  on(canvas, "pointerleave", () => {
    hovered = false;
    schedule();
  });
  on(canvas, "dblclick", reset);
  on(canvas, "keydown", keydown);
  on(canvas, "blur", () => {
    keyboard = false;
    schedule();
  });
  on(window, "blur", refresh);
  on(document, "visibilitychange", refresh);
  on(reduced, "change", refresh);
  schedule();

  return {
    orientation,
    reset,
    get phase() {
      return phase;
    },
    dispose() {
      listeners.abort();
      observer.disconnect();
      pause();
    },
  };
}
