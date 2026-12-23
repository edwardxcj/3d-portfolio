import { Euler, Matrix3, Matrix4, Vector3, MathUtils } from "three";
import { homeAngles, jointRanges } from "./homeMotion.js";

const rad = Math.PI / 180;

// Approximate the visible housings and the swept volume of all finger poses.
// Each sphere is in its own link's local frame, in millimetres. The final
// group is the right hand in the tool frame, including the short adapter.
const envelopes = [
  [
    [0, 0, 12, 66],
    [0, 0, 132, 54],
  ],
  [
    [0, 1, -69, 70],
    [0, 9, 0, 71],
  ],
  [
    [0, -12, 84, 67],
    [0, -87, 61, 68],
    [0, -130, 0, 71],
  ],
  [
    [1, 3, -65, 67],
    [48, 3, 0, 71],
  ],
  [
    [12, -13, 75, 71],
    [72, -72, 49, 71],
    [78, -111, 0, 70],
  ],
  [
    [1, 1, -145, 60],
    [0, 52, -83, 60],
    [0, 47, -6, 60],
  ],
  [
    [11, -10, 16, 63],
    [76, 18, 0, 63],
  ],
  [[0, -8, -18, 50]],
  [
    [0, 0, 65, 80],
    [18, 0, 161, 80],
    [76, 0, 97, 80],
    [74, 82, 55, 65],
  ],
];

export function createArmMotion(model) {
  const links = model.links.slice(1);
  const origins = links.map(({ xyz, rpy }) =>
    new Matrix4()
      .makeRotationFromEuler(new Euler(...rpy, "ZYX"))
      .setPosition(...xyz),
  );
  // Evaluate trial poses separately, without disturbing the displayed robot.
  const frames = model.links.map(() => new Matrix4());
  const turn = new Matrix4();
  function forward(degrees) {
    for (let i = 0; i < links.length; i++) {
      const { lower, upper } = links[i];
      const angle = MathUtils.clamp(degrees[i] * rad, lower, upper);
      frames[i + 1]
        .multiplyMatrices(frames[i], origins[i])
        .multiply(turn.makeRotationZ(angle));
    }
  }

  const spheres = envelopes.map((parts, i) =>
    parts.map(([x, y, z, r]) => ({
      frame: frames[Math.min(i, 7)],
      local: new Vector3(x, y, z).multiplyScalar(0.001),
      center: new Vector3(),
      radius: r * 0.001,
    })),
  );
  function clear(angles) {
    forward(angles);
    for (let i = 0; i < spheres.length; i++) {
      for (const { center, local, frame, radius } of spheres[i]) {
        center.copy(local).applyMatrix4(frame);
        if (i >= 3 && center.z < radius + 0.008) return false;
        if (i < 4) continue;
        // Neighbouring housings share a bearing. The palm is mounted through
        // the last two wrist housings, so also omit that intentional overlap.
        const last = i === 8 ? 5 : i - 2;
        for (let j = 0; j <= last; j++) {
          for (const other of spheres[j]) {
            if (
              center.distanceToSquared(other.center) <
              (other.radius + radius) ** 2
            )
              return false;
          }
        }
      }
    }
    return true;
  }
  function limitAngle(current, index, requested) {
    const next = current.slice();
    const to = MathUtils.clamp(Math.round(requested), ...jointRanges[index]);
    const step = Math.sign(to - current[index]);
    // Check the sweep, including large jumps from keyboard and touch input.
    while (next[index] !== to) {
      const previous = next[index];
      next[index] += step * Math.min(1, Math.abs(to - previous));
      if (!clear(next)) return previous;
    }
    return to;
  }

  // Track the centre of the palm in the Z-up robot frame. The wrist and
  // fingers stay attached to link 7 even while the entire view orbits.
  const tool = frames[7];
  const palmCenter = (out) => out.set(0, 0, 0.075).applyMatrix4(tool);
  forward(homeAngles);
  const home = palmCenter(new Vector3());
  const palm = new Vector3(),
    target = new Vector3(),
    delta = new Vector3();
  const axis = new Vector3(),
    reach = new Vector3(),
    normal = new Matrix3();
  const columns = links.map(() => new Vector3());
  const angles = homeAngles.slice();

  function follow(x, y) {
    // Bias the elbow outwards and turn the forearm as the wrist reaches.
    // The last axis rolls around the palm target without changing its centre.
    angles[0] = homeAngles[0] + 14 * x - 6 * y;
    angles[1] = homeAngles[1] - 13 * x;
    angles[2] = homeAngles[2] - 9 * x + 7 * y;
    angles[3] = homeAngles[3] - 13 * x - 16 * y;
    angles[4] = homeAngles[4] + 19 * x + 10 * y;
    angles[5] = homeAngles[5] + 23 * x + 4 * y;
    angles[6] = homeAngles[6] - 12 * x - 4 * y;
    target.set(
      home.x - 0.131 * x - 0.046 * x * x,
      home.y + 0.115 * x - 0.042 * y,
      home.z - 0.132 * y + 0.027 * y * y,
    );

    for (let iteration = 0; iteration < 6; iteration++) {
      forward(angles);
      delta.subVectors(target, palmCenter(palm));
      if (delta.lengthSq() < 1e-9) break;
      solve(6);
      for (let i = 0; i < 6; i++) {
        angles[i] += MathUtils.clamp(columns[i].dot(delta) / rad, -12, 12);
      }
    }
    return angles;
  }

  // Damped least squares for the selected point. Project the Jacobian
  // onto the screen for direct manipulation, leaving depth unconstrained.
  function solve(count, view) {
    const damping = view ? 0.0064 : 0.0025;
    let xx = damping,
      yy = damping,
      zz = damping,
      xy = 0,
      xz = 0,
      yz = 0;
    for (let i = 0; i < count; i++) {
      const frame = frames[i + 1];
      axis.setFromMatrixColumn(frame, 2);
      reach.setFromMatrixPosition(frame).negate().add(palm);
      const velocity = columns[i].crossVectors(axis, reach);
      if (view) velocity.projectOnPlane(view);
      const { x: a, y: b, z: c } = velocity;
      xx += a * a;
      yy += b * b;
      zz += c * c;
      xy += a * b;
      xz += a * c;
      yz += b * c;
    }
    normal.set(xx, xy, xz, xy, yy, yz, xz, yz, zz).invert();
    delta.applyMatrix3(normal);
  }

  function drag(current, link, anchor, ray, inView) {
    let pose = current;
    const direction = ray.direction;
    forward(pose);
    for (let iteration = 0; iteration < 12; iteration++) {
      palm.copy(anchor).applyMatrix4(frames[link]);
      delta.subVectors(ray.origin, palm).projectOnPlane(direction);
      const error = delta.lengthSq();
      if (error < 1e-7) break;
      solve(link, direction);
      const candidate = pose.slice();
      let accepted = false;
      // Back off at joint limits, the table, or the edge of the display.
      for (let fraction = 1; fraction >= 0.0625; fraction *= 0.5) {
        for (let i = 0; i < link; i++) {
          const step = MathUtils.clamp(columns[i].dot(delta) / rad, -4, 4);
          candidate[i] = MathUtils.clamp(
            pose[i] + fraction * step,
            ...jointRanges[i],
          );
        }
        if (!clear(candidate) || !inView(frames)) continue;
        target.copy(anchor).applyMatrix4(frames[link]);
        if (ray.distanceSqToPoint(target) >= error) continue;
        accepted = true;
        break;
      }
      if (!accepted) break;
      pose = candidate;
    }
    return pose;
  }
  return { follow, limitAngle, clear, drag };
}
