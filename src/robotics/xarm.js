import * as T from "three";
import { homeAngles } from "./homeMotion.js";
import { loadBundle, unpackMesh } from "./meshBundle.js";
import { assembleXHand } from "./xhand.js";

let armData;
export async function loadArm(signal) {
  if (armData) return armData;
  const asset = await import("../assets/xarm/xarm7.bin?url");
  const data = await loadBundle(asset.default, signal);
  if (data.links.length !== 8) throw new Error("Unexpected xArm model");
  armData = data;
  return data;
}

export function assembleArm(data, handData) {
  const frame = new T.Group();
  // UFACTORY link coordinates are Z-up, +X forward. Face the page copy.
  frame.rotation.set(-Math.PI / 2, 0, Math.PI);
  const shell = new T.MeshStandardMaterial({
    color: 0xd5dbe0,
    roughness: 0.28,
    metalness: 0.31,
    envMapIntensity: 0.56,
  });
  const metal = new T.MeshStandardMaterial({
    color: 0x546574,
    roughness: 0.29,
    metalness: 0.81,
    envMapIntensity: 0.86,
  });
  const graphite = new T.MeshStandardMaterial({
    color: 0x202832,
    roughness: 0.33,
    metalness: 0.7,
  });
  let parent = frame;
  const joints = [];
  data.links.forEach((link, index) => {
    const body = new T.Group();
    body.name = index ? "link" + index : "link_base";
    if (index) {
      body.position.fromArray(link.xyz);
      body.rotation.set(...link.rpy, "ZYX");
      joints.push({
        body,
        origin: body.quaternion.clone(),
        lower: link.lower,
        upper: link.upper,
      });
    }
    for (const part of link.parts) {
      const material =
        part.surface === "shell"
          ? shell
          : index === 0 || index === data.links.length - 1
            ? graphite
            : metal;
      body.add(new T.Mesh(unpackMesh(part), material));
    }
    parent.add(body);
    parent = body;
  });
  const flange = parent;
  // The last link already ends at the mounting face. Bridge the two
  // flanges with a short display adapter and retain both models' metre units.
  const thickness = 0.007;
  const adapter = new T.Mesh(
    new T.CylinderGeometry(0.025, 0.031, thickness, 64),
    metal,
  );
  adapter.rotation.x = Math.PI / 2;
  adapter.position.z = thickness / 2;
  flange.add(adapter);
  const shadow = (object) => {
    if (object.isMesh) object.castShadow = object.receiveShadow = true;
  };
  frame.traverse(shadow);
  let hand;
  function replaceHand(model) {
    const next = assembleXHand(model);
    next.frame.traverse(shadow);
    // Undo the freestanding viewer's upward orientation. Both vendor
    // models use +Z along the tool axis in their local frames.
    next.frame.quaternion.identity();
    next.frame.position.z = thickness;
    if (hand) flange.remove(hand.frame);
    flange.add(next.frame);
    hand = next;
  }
  replaceHand(handData);
  const degrees = [];
  function setJoints(angles) {
    joints.forEach(({ body, origin, lower, upper }, i) => {
      body.quaternion.copy(origin);
      const angle = T.MathUtils.clamp(angles[i], lower, upper);
      degrees[i] = T.MathUtils.radToDeg(angle);
      body.rotateZ(angle);
    });
  }
  setJoints(homeAngles.map(T.MathUtils.degToRad));
  return {
    frame,
    flange,
    get hand() {
      return hand;
    },
    replaceHand,
    degrees,
    setJoints,
  };
}
