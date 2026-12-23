import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { MathUtils, Vector3 } from "three";
import { homeAngles } from "../src/robotics/homeMotion.js";
import { buildInspection } from "../src/robotics/inspectionRig.js";
import { assembleArm } from "../src/robotics/xarm.js";
import { poseAngles } from "../src/robotics/xhand.js";

const read = (name) =>
  readFileSync(new URL("../src/assets/" + name, import.meta.url));
const model = (name) => JSON.parse(gunzipSync(read(name + ".bin")));
const arm = model("xarm/xarm7");
const right = model("xhand/right"),
  left = model("xhand/left");

test("The seven xArm joint frames use indexed, finite UFACTORY meshes", () => {
  assert.equal(arm.license, read("xarm/LICENSE").toString());
  assert.equal(arm.links.length, 8);
  const { frame, flange } = assembleArm(arm, right);
  let parent = frame;
  for (const [i, link] of arm.links.entries()) {
    const group = frame.getObjectByName(i ? "link" + i : "link_base");
    assert.equal(group.parent, parent);
    assert.ok(link.parts.length);
    for (const obj of group.children.filter((child) => child.isMesh)) {
      const geo = obj.geometry;
      assert.ok(geo.attributes.normal.array.every(Number.isFinite));
      assert.ok(
        geo.index.array.every((idx) => idx < geo.attributes.position.count),
      );
    }
    if (i) {
      assert.deepEqual(group.position.toArray(), link.xyz);
      const angle = MathUtils.degToRad(homeAngles[i - 1]);
      assert.ok(angle >= link.lower && angle <= link.upper);
    }
    parent = group;
  }
  assert.equal(flange, parent);
});

test("Each xArm joint stops at its model limits", () => {
  const rig = assembleArm(arm, right);
  const links = arm.links.slice(1);
  const rotations = () =>
    links.map((_, i) =>
      rig.frame.getObjectByName("link" + (i + 1)).quaternion.clone(),
    );
  for (const bound of ["lower", "upper"]) {
    const limits = links.map((link) => link[bound]);
    rig.setJoints(limits);
    const expected = rotations();
    rig.setJoints(limits.map((q) => q + (bound === "lower" ? -1 : 1)));
    assert.deepEqual(rotations(), expected);
  }
});

test("Projects grip closes and reopens the hand without rotating the palm or reframing the camera", () => {
  const rig = buildInspection(arm, right);
  try {
    const { scene, camera } = rig;
    const wrist = scene.getObjectByName("link7");
    const palm = wrist.getObjectByName("right_hand_link");
    const index = palm.getObjectByName("right_hand_index_sensor_link");
    const orbit = { phi: Math.PI / 2 - 0.17, theta: -0.13 };
    const center = new Vector3(0, 0, 0.068);
    const sample = (t, grip) => {
      rig.update(t, grip, orbit);
      scene.updateMatrixWorld(true);
      camera.updateMatrixWorld(true);
      const tip = palm.worldToLocal(index.getWorldPosition(new Vector3()));
      return {
        fixed: [
          wrist.matrixWorld.clone(),
          palm.matrixWorld.clone(),
          camera.matrixWorld.clone(),
          camera.projectionMatrix.clone(),
        ],
        distance: tip.distanceTo(center),
      };
    };
    const start = sample(0, 0);
    assert.ok(new Vector3(1, 0, 0).transformDirection(palm.matrixWorld).y < 0);
    assert.ok(
      index.getWorldPosition(new Vector3()).y <
        palm.getWorldPosition(new Vector3()).y,
    );
    let previous = start.distance;
    for (let i = 0; i <= 20; i++) {
      const grip = 1 - Math.abs(10 - i) / 10;
      const frame = sample(i + 1, grip);
      assert.deepEqual(frame.fixed, start.fixed);
      if (i === 10) assert.ok(frame.distance < start.distance - 0.025);
      if (i > 0)
        assert.ok(
          i <= 10 ? frame.distance < previous : frame.distance > previous,
        );
      previous = frame.distance;
    }
    assert.equal(previous, start.distance);
  } finally {
    rig.dispose();
  }
});

test("Both XHAND 1 models stay mounted through swaps and finger gestures", () => {
  const rig = assembleArm(arm, right);
  const matrix = () => rig.flange.matrixWorld.toArray();
  for (const hand of [right, left, right]) {
    rig.frame.updateMatrixWorld(true);
    const before = matrix();
    rig.replaceHand(hand);
    rig.frame.updateMatrixWorld(true);
    assert.deepEqual(matrix(), before);
    assert.equal(rig.flange.children.filter((m) => m.isGroup).length, 1);
    const palm = rig.hand.frame.getObjectByName(hand.side + "_hand_link");
    const center = new Vector3(0, 0, 0.007);
    for (const from of Object.keys(poseAngles))
      for (const to of Object.keys(poseAngles)) {
        if (from === to) continue;
        for (let k = 0; k <= 20; k++) {
          const t = k / 20;
          rig.hand.setPose(
            poseAngles[from].map((q, i) =>
              MathUtils.lerp(q, poseAngles[to][i], t),
            ),
          );
          rig.frame.updateMatrixWorld(true);
          const position = rig.flange.worldToLocal(
            palm.getWorldPosition(new Vector3()),
          );
          assert.ok(position.distanceTo(center) < 1e-8);
          const axis = rig.flange.worldToLocal(
            palm.localToWorld(new Vector3(0, 0, 0.01)),
          );
          assert.ok(axis.distanceTo(new Vector3(0, 0, 0.017)) < 1e-8);
          const fingertips = rig.hand.frame.getObjectByName(
            hand.side + "_hand_mid_sensor_link",
          );
          assert.ok(fingertips.getWorldPosition(new Vector3()).y > 0.05);
        }
      }
  }
});
