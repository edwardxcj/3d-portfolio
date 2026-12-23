import { MathUtils } from "three";
import { poseAngles } from "./xhand.js";

const open = poseAngles.Open;
const relaxed = [
  0.98, 0.34, 0.61, 0.05, 0.82, 0.93, 0.88, 0.98, 0.97, 1.05, 1.04, 1.1,
];
// A free-moving middle or index finger can cross the thumb's path when
// operated independently. Keep the thumb outside the curled fingers.
const closed = [1.45, 0.43, 0.96, ...poseAngles.Grip.slice(3)];
const drives = [
  ["thumb", 0, 3],
  ["index", 3, 6],
  ["middle", 6, 8],
  ["ring", 8, 10],
  ["little", 10, 12],
];

export function fingerDrive({ setPose }) {
  const angles = [...relaxed];
  function pose(curl = 0, spread = 0, fingers) {
    for (const [name, start, end] of drives) {
      const value = MathUtils.clamp(fingers?.[name] ?? curl, -1, 1);
      const target = value < 0 ? open : closed;
      for (let i = start; i < end; i++) {
        angles[i] = MathUtils.lerp(relaxed[i], target[i], Math.abs(value));
      }
    }
    // Only the index has a separate lateral joint.
    angles[3] +=
      0.015 *
      MathUtils.clamp(spread, -1, 1) *
      (1 - Math.abs(fingers?.index ?? curl));
    setPose(angles);
  }
  return pose;
}
