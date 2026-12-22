// The cursor is normalized to [-1, 1] on each axis. The two links and wrist
// use coordinates from the source artwork, with positive Y pointing down.
export function solveIK(nx, ny) {
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

  nx = Number.isFinite(nx) ? clamp(nx, -1, 1) : 0;
  ny = Number.isFinite(ny) ? clamp(ny, -1, 1) : 0;
  if (nx === 0 && ny === 0) return { shoulder: 0, elbow: 0, wrist: 0 };

  const upperLength = 320;
  const lowerLength = Math.hypot(473, 162);
  const upperRest = Math.PI / 2;
  const lowerRest = Math.atan2(-162, -473);

  const fingerX =
    789 + 125 * nx + 90 * (Math.sqrt(nx * nx + 0.08) - Math.sqrt(0.08));
  // The hose bundle needs more headroom as the hand swings to the right.
  const clearance = 53 * Math.min(ny, 0) ** 2 * (0.86 + 0.7 * nx);
  const fingerY = 590 + 101 * ny - 43 * ny * ny + clearance;
  const handRoll = 0.515 * nx + 0.08 * ny;
  const handCos = Math.cos(handRoll);
  const handSin = Math.sin(handRoll);

  // Subtract the rotated wrist-to-fingertip vector, (-158,+258), in image
  // coordinates. A +z rotation uses R(a)(x,y)=(cx+sy,-sx+cy) when y is down.
  const targetWristX = fingerX + 158 * handCos - 258 * handSin;
  const targetWristY = fingerY - 158 * handSin - 258 * handCos;
  const targetX = targetWristX - 1420;
  const targetY = 490 - targetWristY;

  const cosineBend = clamp(
    (targetX * targetX +
      targetY * targetY -
      upperLength * upperLength -
      lowerLength * lowerLength) /
      (2 * upperLength * lowerLength),
    -1,
    1,
  );
  const bend = Math.acos(cosineBend);
  let shoulder = wrap(
    Math.atan2(targetY, targetX) -
      Math.atan2(
        lowerLength * Math.sin(bend),
        upperLength + lowerLength * Math.cos(bend),
      ) -
      upperRest,
  );
  shoulder = clamp(
    shoulder,
    -Math.asin(98 / upperLength),
    Math.asin(128 / upperLength),
  );

  const elbowX = 1420 - upperLength * Math.sin(shoulder);
  const elbowY = 490 - upperLength * Math.cos(shoulder);
  // Recompute direction from the constrained elbow. This also keeps the lower
  // link rigid if future target tuning ever engages the shoulder hard guard.
  const lowerAngle = Math.atan2(elbowY - targetWristY, targetWristX - elbowX);
  const elbow = wrap(lowerAngle - lowerRest - shoulder);
  const wrist = handRoll - shoulder - elbow;

  return { shoulder, elbow, wrist };
}
