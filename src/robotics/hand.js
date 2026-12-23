import { Group, MathUtils } from "three";
import {
  machine,
  handFinish,
  rubber,
  carbon,
  gunmetal,
  titanium,
  chrome,
  ceramic,
  light,
} from "./handFinish.js";

// Local +Z is the back of the hand. The knuckles form a shallow arch.
// Lengths are measured between pivot centres, including the end of each pad.
const digits = [
  {
    name: "little",
    socket: [-71, -125, -4],
    size: 0.77,
    lengths: [60, 44, 36],
    fan: -0.34,
    rest: [0.475, 0.77, 0.55],
  },
  {
    name: "ring",
    socket: [-26, -130, 1],
    size: 0.885,
    lengths: [73, 55, 44],
    fan: -0.147,
    rest: [0.49, 0.71, 0.52],
  },
  {
    name: "middle",
    socket: [18, -137, 4],
    size: 0.93,
    lengths: [84, 63, 49],
    fan: 0.0,
    rest: [0.48, 0.72, 0.54],
  },
  {
    name: "index",
    socket: [61, -128, -2],
    size: 0.9,
    lengths: [69, 51, 39],
    fan: 0.105,
    rest: [0.375, 0.62, 0.475],
  },
  { name: "thumb", socket: [69, -59, -12], size: 1.08, lengths: [63, 55, 46] },
];

function palmHousing(root, material) {
  const { loft, plate, barrel, screw, assemble } = machine(root, material);
  // Annular wrist coupling with a recessed flex boot between locking rings.
  barrel("y", 0, 0, -30, 45, 37, rubber, 3, 40);
  for (const [a, b, r, surface] of [
    [-27, -18, 43, gunmetal],
    [-17, -14, 44, chrome],
    [-13, 0, 42, carbon],
    [1, 4, 41, chrome],
    [5, 11, 42, gunmetal],
    [14, 23, 39, carbon],
    [23, 25, 39, chrome],
    [26, 32, 40, gunmetal],
  ])
    barrel("y", 0, 0, a, b, r, surface, 1, 40);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    barrel(
      "y",
      Math.cos(a) * 38,
      Math.sin(a) * 38,
      -12,
      -2,
      4,
      gunmetal,
      1,
      10,
    );
  }
  // Taper from the round wrist into a broad but shallow metacarpal housing.
  loft(
    [
      [21, 37, 27, 0, 0, 0.52],
      [32, 48, 33],
      [60, 73, 34],
      [77, 82, 33],
      [100, 83, 30],
      [111, 79, 26],
      [123, 63, 20, 6, 0, 0.55],
      [131, 42, 15, 6, 0, 0.34],
    ],
    carbon,
    0.56,
    40,
  );
  loft(
    [
      [30, 32, 15, 0, -13],
      [58, 57, 17, 0, -15],
      [93, 70, 16, 0, -16],
      [108, 64, 11, 0, -16],
      [116, 51, 6, 0, -15],
    ],
    rubber,
  );
  // A single continuous dorsal plate with fasteners set in the corners.
  loft(
    [
      [27, 32, 4, 0, 27, 0.54],
      [36, 48, 6, 0, 29],
      [65, 70, 8, 0, 29],
      [95, 73, 8, 0, 26],
      [111, 62, 7, 0, 23],
      [118, 47, 5, 0, 20],
    ],
    carbon,
    0.43,
    40,
  );
  loft(
    [
      [31, 31, 2, 0, 32, 0.48],
      [34, 38, 4, 0, 33],
      [42, 45, 6, 0, 34],
      [69, 65, 7, 0, 35],
      [89, 67, 7, 0, 33],
      [105, 61, 6, 0, 30],
      [112, 53, 5, 0, 28],
      [114, 49, 3, 0, 28, 0.74],
    ],
    [0.185, 0.34, 0.46, 0],
    0.5,
    40,
  );
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      plate(62 + i * 10, 68 + i * 10, 22, 3, side * 30, -31, carbon, 1.8);
    screw(side * 31, 48, 40.1, 2.6);
    screw(side * 49, 99, 36.4, 2.6);
    loft(
      [
        [41, 6, 6, side * 52, 0],
        [60, 10, 18, side * 67, 2],
        [85, 11, 21, side * 75, 3],
        [104, 10, 16, side * 76, 2],
        [112, 6, 9, side * 74, 1],
      ],
      gunmetal,
      0.62,
    );
    for (let i = 0; i < 3; i++)
      plate(65 + i * 9, 69 + i * 9, 4.3, 12, side * 81, 2, rubber, 1.4);
  }
  for (const {
    socket: [x, y, z],
    size,
    name,
  } of digits) {
    if (name === "thumb") continue;
    plate(-y - 36, -y + 1, 17 * size, 17 * size, x, z, gunmetal, 5, 0.9);
    plate(-y - 29, -y - 6, 11 * size, 6 * size, x, z + 15, carbon, 3);
  }
  assemble();
}

function link(parent, material, length, scale, end, saddle) {
  const { loft, plate, barrel, screw, assemble } = machine(parent, material);
  const r = scale * 15.6;
  // Coaxial bearing, recessed end caps, polished axle and hex sockets.
  const pin = (width, radius, finish, bevel, steps = 20) =>
    barrel("x", 0, 0, -width * r, width * r, radius * r, finish, bevel, steps);
  pin(0.92, 0.88, carbon, 2.4);
  for (const side of [-1, 1]) {
    const x = side * r * 0.61;
    barrel(
      "x",
      0,
      0,
      x - 0.057 * r,
      x + 0.057 * r,
      0.895 * r,
      gunmetal,
      0.36,
      20,
    );
  }
  pin(0.985, 0.69, chrome, 1.6);
  pin(1.005, 0.56, gunmetal, 1.4);
  pin(1.032, 0.38, carbon, 0.8, 12);
  pin(1.048, 0.19, chrome, 0.45, 6);
  const stop = length - (end ? 0.72 : 0.67) * r;
  // Dark internal link remains seated in both bearings at maximum flexion.
  plate(1, end ? stop : length, 0.67 * r, 0.68 * r, 0, 0, carbon, r * 0.26);
  const w = r * (saddle ? 1.12 : 1);
  const taper = end ? 0.82 : 1;
  loft(
    [
      [r * 0.52, 0.55 * w, 0.53 * r, 0, 0, 0.28],
      [r * 0.72, 0.82 * w, 0.73 * r, 0, 0, 0.63],
      [r * 0.99, 0.92 * w, 0.82 * r],
      [stop - 4, 0.85 * w, 0.75 * r],
      [stop, 0.69 * w, 0.6 * r, 0, 0, 0.65],
    ],
    gunmetal,
    0.53,
  );
  const z = r * 0.73;
  loft(
    [
      [r * 0.8, 0.55 * w, 0.15 * r, 0, z, 0.54],
      [r * 0.96, 0.78 * w, 0.29 * r, 0, z],
      [r * 1.13, 0.79 * w, 0.32 * r, 0, z],
      [stop - 4, 0.71 * w * taper, 0.28 * r, 0, z - 0.6],
      [stop - 1, 0.65 * w * taper, 0.2 * r, 0, z - 1],
      [stop, 0.54 * w * taper, 0.12 * r, 0, z - 1, 0.62],
    ],
    end ? ceramic : titanium,
    0.43,
  );
  screw(-0.33 * w, 1.32 * r, 1.04 * r, 1.52 * scale);
  if (length > 3.2 * r) screw(0.31 * w, stop - 5, 0.99 * r - 0.7, 1.36 * scale);
  if (!end) {
    for (const side of [-1, 1]) {
      plate(
        r * 0.76,
        stop - 1,
        r * 0.11,
        r * 0.31,
        side * w * 0.86,
        0,
        carbon,
        0.86,
      );
      if (!saddle)
        plate(
          r * 1.26,
          stop - 6,
          r * 0.052,
          r * 0.067,
          side * w * 0.967,
          1,
          light,
          0.52,
        );
    }
    plate(r * 0.81, stop, 0.71 * r, 0.22 * r, 0, -0.72 * r, rubber, 2.1, 0.92);
  } else {
    // Rounded tactile pad rolls up over the leading edge of the last link.
    loft(
      [
        [r * 0.88, 0.59 * r, 0.25 * r, 0, -0.55 * r, 0.46],
        [r * 1.24, 0.84 * r, 0.49 * r, 0, -0.52 * r],
        [stop - 2, 0.87 * r, 0.67 * r, 0, -0.36 * r],
        [length - 0.52 * r, 0.85 * r, 0.89 * r, 0, -0.08 * r],
        [length - 0.22 * r, 0.67 * r, 0.76 * r, 0, -0.04 * r],
        [length - 0.06 * r, 0.42 * r, 0.47 * r],
        [length, 0.22 * r, 0.23 * r],
      ],
      rubber,
      0.74,
    );
    for (let i = 0; i < 4; i++) {
      const t = length - (0.66 + i * 0.22) * r;
      plate(t - 1, t + 1, 0.62 * r, 0.062 * r, 0, -r, carbon, 0.47);
    }
  }
  assemble();
}

function digitRig(root, material, spec) {
  const joints = [];
  let parent = root;
  for (const [i, part] of ["base", "middle", "tip", "end"].entries()) {
    const node = new Group();
    node.name = spec.name + "-" + part;
    if (!i) node.position.set(...spec.socket);
    else node.position.y = -spec.lengths[i - 1];
    parent.add(node);
    if (i < 3) {
      link(
        node,
        material,
        spec.lengths[i],
        spec.size * [1, 0.9, 0.815][i],
        i === 2,
        spec.name === "thumb" && i === 0,
      );
      joints.push(node);
    }
    parent = node;
  }
  return joints;
}

export function createHand() {
  const root = new Group();
  const material = handFinish();
  palmHousing(root, material);
  const joints = digits.map((d) => digitRig(root, material, d));
  function pose(curl = 0, spread = 0, fingers) {
    for (let i = 0; i < 4; i++) {
      const [base, middle, tip] = joints[i];
      const { fan, rest, name } = digits[i];
      const f = MathUtils.clamp(fingers?.[name] ?? curl, -1, 1);
      const open = Math.max(0, -f),
        close = Math.max(0, f);
      const splay =
        1 + 0.13 * open + 0.14 * MathUtils.clamp(spread, -1, 1) - 0.94 * close;
      // Little and ring fingers lead the power grip. The distal hinge
      // follows the middle joint, with some extension retained at rest.
      const bend = close * (1 + (0.2 - 0.13 * i) * (1 - close));
      base.rotation.set(
        rest[0] * (1 - 0.5 * open) + (1.29 - rest[0]) * bend,
        -fan * 0.49 - 0.044 * (1 - close),
        fan * splay,
        "ZYX",
      );
      middle.rotation.x = rest[1] * (1 - 0.83 * open) + (1.43 - rest[1]) * bend;
      tip.rotation.x =
        rest[2] * (1 - 0.82 * open) + (0.9 - rest[2]) * bend * bend;
    }
    // The thumb has a saddle rotation, then two hinges. Rotate its
    // flexion plane across the palm before drawing the pad inward.
    const [saddle, mcp, ip] = joints[4];
    const thumb = MathUtils.clamp(fingers?.thumb ?? curl, -1, 1);
    const open = Math.max(0, -thumb),
      close = Math.max(0, thumb);
    saddle.rotation.set(
      0.47 + 0.03 * close - 0.13 * open,
      1.13 + 0.17 * close,
      0.93 + 0.18 * open + 0.43 * close + 1.11 * close * (1 - close),
      "ZXY",
    );
    mcp.rotation.x = 0.6 + 0.44 * close - 0.28 * open;
    ip.rotation.x = 0.54 + 0.61 * close * close - 0.26 * open;
  }
  pose();
  return { root, pose };
}
