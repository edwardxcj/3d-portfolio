import * as T from "three";
import { loadBundle, unpackMesh } from "./meshBundle.js";

// RobotEra XHAND1, MH2.25. The gzip bundles include the original MIT notice,
// joint origins, axes and limits, and the visual meshes in link coordinates.
const models = new Map();
export async function loadHand(side, signal) {
  if (models.has(side)) return models.get(side);
  const asset =
    side === "right"
      ? await import("../assets/xhand/right.bin?url")
      : await import("../assets/xhand/left.bin?url");
  const model = await loadBundle(asset.default, signal);
  if (model.side !== side) throw new Error("Unexpected XHAND 1 side");
  // Cache only the immutable model data. Each scene builds its own
  // objects so disposing one canvas cannot release another's geometry.
  models.set(side, model);
  return model;
}

export const poseAngles = {
  Open: [0.76, 0.29, 0.42, 0.07, 0.14, 0.24, 0.16, 0.27, 0.2, 0.31, 0.24, 0.34],
  Pinch: [1.05, 0.9, 0.425, 0.04, 0.94, 1.07, 0.37, 0.5, 0.49, 0.64, 0.6, 0.76],
  Grip: [1.45, 0.56, 1.05, 0.03, 1.58, 1.66, 1.63, 1.69, 1.67, 1.72, 1.7, 1.74],
};

// Let the fingertips tuck in before bringing the thumb across the index.
export function setGripAngles(angles, grip) {
  const thumb = grip * (0.4 + 0.6 * grip);
  for (let i = 0; i < angles.length; i++) {
    angles[i] = T.MathUtils.lerp(
      poseAngles.Open[i],
      poseAngles.Grip[i],
      i < 3 ? thumb : grip,
    );
  }
}

export function assembleXHand(data) {
  const geometries = data.meshes.map(unpackMesh);
  const frame = new T.Group();
  // URDF Z runs from the wrist toward the fingertips. Palm faces +X.
  frame.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(
      new T.Vector3(0, 0, -1),
      new T.Vector3(-1, 0, 0),
      new T.Vector3(0, 1, 0),
    ),
  );
  const shell = new T.MeshStandardMaterial({
    color: 0xd7dce2,
    metalness: 0.37,
    roughness: 0.25,
    envMapIntensity: 0.68,
  });
  const body = new T.MeshStandardMaterial({
    color: 0x303842,
    metalness: 0.62,
    roughness: 0.34,
    envMapIntensity: 0.97,
  });
  const pad = new T.MeshStandardMaterial({
    color: 0x434a55,
    metalness: 0.08,
    roughness: 0.72,
  });
  const links = new Map(),
    joints = [];
  for (const link of data.links) {
    const mesh = new T.Mesh(
      geometries[link.mesh],
      link.color[0] > 0.8 ? shell : link.color[0] > 0.25 ? pad : body,
    );
    mesh.name = link.name;
    mesh.position.fromArray(link.xyz);
    mesh.rotation.set(...link.rpy, "ZYX");
    (link.parent ? links.get(link.parent) : frame).add(mesh);
    links.set(link.name, mesh);
    if (link.joint)
      joints.push({
        mesh,
        origin: mesh.quaternion.clone(),
        axis: new T.Vector3(...link.axis),
        lower: link.lower,
        upper: link.upper,
      });
  }
  const rotation = new T.Quaternion();
  function setPose(angles) {
    joints.forEach(({ mesh, axis, origin, lower, upper }, i) => {
      const angle = T.MathUtils.clamp(angles[i], lower, upper);
      mesh.quaternion
        .copy(origin)
        .multiply(rotation.setFromAxisAngle(axis, angle));
    });
  }
  setPose(poseAngles.Open);
  return { frame, setPose, materials: { shell, body, pad } };
}
