const turn = Math.PI * 2;
const half = Math.PI;
const side = Math.PI * 0.36;
const stops = [0, side, half, turn - side];
const limit = (value, min, max) => Math.max(min, Math.min(max, value));

// Find the nearest landmark on the current revolution, even when turning
// backwards across zero. A free drag can still stop between landmarks.
function closest(angle) {
  let distance = Infinity;
  let index = 0;
  let value = 0;
  stops.forEach((radians, i) => {
    const absolute = radians + turn * Math.round((angle - radians) / turn);
    const gap = Math.abs(angle - absolute);
    if (gap < distance) {
      index = i;
      value = absolute;
      distance = gap;
    }
  });
  return { index, value, distance };
}

export function createOrbit({ moveTo, schedule, onStation, reduced }) {
  let yaw = 0;
  let lift = 0;
  let gesture;
  let speed = 0;
  let destination = null;
  let station = 0;
  let adjustment = 0;

  function go(step) {
    const anchor = closest(destination ?? yaw);
    const next = (anchor.index + step + stops.length) % stops.length;
    const stepAngle = stops[next] - stops[anchor.index];
    destination =
      anchor.value + stepAngle + (step * stepAngle < 0 ? step * turn : 0);
    speed = 0;
    schedule();
  }

  function reset() {
    destination = Math.round(yaw / turn) * turn;
    speed = lift = adjustment = 0;
    schedule();
  }

  function start(event, width) {
    gesture = {
      x: event.clientX,
      y: event.clientY,
      angle: yaw,
      previous: yaw,
      at: event.timeStamp,
      unit: Math.PI / Math.max(200, width * (width < 681 ? 0.73 : 0.36)),
      dragging: false,
    };
    speed = 0;
    destination = null;
  }

  function move(event) {
    if (!gesture) return false;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.dragging && Math.hypot(dx, dy) < 6) return false;
    gesture.dragging = true;
    yaw = gesture.angle + dx * gesture.unit;
    lift = limit(dy * gesture.unit * 0.22, -0.14, 0.14);
    const dt = (event.timeStamp - gesture.at) / 1000;
    if (dt > 0) {
      const instant = limit((yaw - gesture.previous) / dt, -7.8, 7.8);
      speed += (instant - speed) * (1 - Math.exp(-dt * 26));
      gesture.previous = yaw;
      gesture.at = event.timeStamp;
    }
    schedule();
    return true;
  }

  function release(event) {
    if (!gesture) return;
    if (!event || reduced.matches || event.timeStamp - gesture.at > 90)
      speed = 0;
    gesture = null;
    lift = 0;
    schedule();
  }

  function update(dt) {
    if (!gesture) {
      // Exponential friction, integrated over elapsed time to feel the same at 60 or 120 Hz.
      const loss = Math.exp(-5.6 * dt);
      if (reduced.matches) speed = 0;
      yaw += (speed * (1 - loss)) / 5.6;
      speed *= loss;
      if (Math.abs(speed) < 0.025) {
        speed = 0;
        const near = closest(yaw);
        if (
          destination === null &&
          near.distance < 0.14 &&
          near.distance > 0.0001
        )
          destination = near.value;
      }
      if (destination !== null) {
        if (Math.abs(yaw - destination) < 0.001 || reduced.matches) {
          yaw = destination;
          destination = null;
        } else yaw += (destination - yaw) * (1 - Math.exp(-dt * 10));
      }
    }
    const near = closest(yaw);
    if (near.index !== station) {
      station = near.index;
      onStation(station);
    }
    const active = near.index !== 0 || near.distance > 0.28;
    moveTo(active, Boolean(gesture?.dragging));
    adjustment += (lift - adjustment) * (1 - Math.exp(-dt * 17));
    if (Math.abs(lift - adjustment) < 0.00025) adjustment = lift;
    if ((!gesture && speed) || destination !== null || adjustment !== lift)
      schedule();
    return { yaw, pitch: adjustment, dragging: Boolean(gesture?.dragging) };
  }
  return { go, reset, start, move, release, update };
}
