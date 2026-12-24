// Absolute display angles, in joint order from the base to the tool flange.
// Give the rotary axes one full turn in the UI and extra travel at the wrist.
export const homeAngles = [9, 17, 6, 62, 4, -4, 138];
export const jointRanges = [
  [-180, 180],
  [-117, 120],
  [-180, 180],
  [-10, 225],
  [-180, 180],
  [-96, 180],
  [-180, 360],
];

// Lower the hand at either end of the reach and close it for the return.
// Use the same normalised palm target and grip range as the pointer controls.
export function previewMotion(seconds) {
  const phase = (Math.PI * 2 * seconds) / 8;
  const reach = Math.sin(phase);
  const lift = (1 - Math.cos(phase)) / 2;
  const t = Math.min(1, Math.max(0, 2 * lift - 0.5));
  return {
    x: 0.54 * reach,
    y: 0.52 * reach * reach - 0.32 * lift,
    grip: -1 + 1.9 * t * t * (3 - 2 * t),
  };
}
