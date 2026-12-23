import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { Vector3 } from "three";
import { homeAngles, jointRanges } from "../src/robotics/homeMotion.js";
import { createLabRobot } from "../src/robotics/armRig.js";
import { fingerDrive } from "../src/robotics/wristHand.js";
import { assembleXHand } from "../src/robotics/xhand.js";

const base = new URL("../src/assets/", import.meta.url);
function readModel(name) {
  return JSON.parse(gunzipSync(readFileSync(new URL(name + ".bin", base))));
}

test("The five homepage sliders move only their XHAND 1 finger", () => {
  const hand = assembleXHand(readModel("xhand/right"));
  const pose = fingerDrive(hand);
  const root = hand.frame;
  pose();
  const fingers = {
    thumb: "thumb",
    index: "index",
    middle: "mid",
    ring: "ring",
    little: "pinky",
  };
  const tips = Object.values(fingers).map((digit) =>
    root.getObjectByName("right_hand_" + digit + "_sensor_link"),
  );
  const positions = () =>
    tips.map((tip) => tip.getWorldPosition(new Vector3()));
  const neutral = positions();
  for (const [i, name] of Object.keys(fingers).entries()) {
    for (const value of [-1, 1]) {
      pose(0, 0, { [name]: value });
      positions().forEach((point, j) => {
        if (i === j) assert.ok(point.distanceTo(neutral[j]) > 0.01, name);
        else assert.deepEqual(point, neutral[j]);
      });
    }
  }
  pose(1);
  const grip = positions();
  pose(0, 0, Object.fromEntries(Object.keys(fingers).map((key) => [key, 1])));
  assert.deepEqual(positions(), grip);
  pose();
  assert.deepEqual(positions(), neutral);
});

test("Homepage tracking moves all seven joints and keeps the xArm base fixed", () => {
  const rig = createLabRobot(
    {},
    readModel("xarm/xarm7"),
    readModel("xhand/right"),
  );
  try {
    const base = rig.scene.getObjectByName("link_base");
    const position = base.getWorldPosition(new Vector3());
    const links = Array.from({ length: 7 }, (_, i) =>
      base.getObjectByName("link" + (i + 1)),
    );
    const home = links.map((link) => link.quaternion.clone());
    const palm = base.getObjectByName("right_hand_link");
    const center = (x, y) => {
      rig.pose(x, y);
      return palm.localToWorld(new Vector3(0, 0, 0.068));
    };
    const rest = center(0, 0);
    const left = center(-1, 0);
    const right = center(1, 0);
    assert.ok(left.x < rest.x && rest.x < right.x);
    links.forEach((link, i) =>
      assert.ok(link.quaternion.angleTo(home[i]) > 0.01),
    );
    assert.deepEqual(base.getWorldPosition(new Vector3()), position);
    assert.ok(center(0, -1).y > rest.y && center(0, 1).y < rest.y);
    assert.deepEqual(center(0, 0), rest);
  } finally {
    rig.dispose();
  }
});

test("Homepage grip curls the fingers without moving the wrist or palm", () => {
  const rig = createLabRobot(
    {},
    readModel("xarm/xarm7"),
    readModel("xhand/right"),
  );
  try {
    const wrist = rig.scene.getObjectByName("link7");
    const palm = wrist.getObjectByName("right_hand_link");
    const index = palm.getObjectByName("right_hand_index_sensor_link");
    const center = new Vector3(0, 0, 0.068);
    const angles = homeAngles.slice();
    angles[6] += 25;
    const reach = homeAngles.slice();
    reach[0] = rig.motion.limitAngle(homeAngles, 0, 180);
    const initial = index.getWorldPosition(new Vector3());
    // At rest the fingers point down and the palm faces the work surface.
    assert.ok(initial.y < palm.getWorldPosition(new Vector3()).y);
    assert.ok(new Vector3(1, 0, 0).transformDirection(palm.matrixWorld).y < 0);
    rig.pose(0, 0, -1);
    assert.deepEqual(index.getWorldPosition(new Vector3()), initial);
    for (const pose of [
      (curl) => rig.pose(0, 0, curl),
      (curl) => rig.pose(-0.8, 0.6, curl),
      (curl) => rig.pose(0.7, -0.5, curl, 0.4, 0.1),
      (curl) => rig.pose(0, 0, 0, -0.3, 0.1, { angles, index: curl }),
      // At full reach, changing finger bounds must not reframe the assembly.
      (curl) => rig.pose(0, 0, curl, 0, 0.1, { angles: reach }),
    ]) {
      const sample = (curl) => {
        pose(curl);
        rig.scene.updateMatrixWorld(true);
        const tip = palm.worldToLocal(index.getWorldPosition(new Vector3()));
        return {
          wrist: wrist.matrixWorld.clone(),
          palm: palm.matrixWorld.clone(),
          distance: tip.distanceTo(center),
        };
      };
      const start = sample(-1);
      for (const curl of [-0.5, 0, 0.5, 1, 0.5, 0, -0.5, -1]) {
        const frame = sample(curl);
        assert.deepEqual(frame.wrist, start.wrist);
        assert.deepEqual(frame.palm, start.palm);
        if (curl === 1) assert.ok(frame.distance < start.distance - 0.025);
        if (curl === -1) assert.equal(frame.distance, start.distance);
      }
    }
  } finally {
    rig.dispose();
  }
});

test("Each xArm control rotates only its own local axis and carries the XHAND with it", () => {
  const rig = createLabRobot(
    {},
    readModel("xarm/xarm7"),
    readModel("xhand/right"),
  );
  try {
    const links = homeAngles.map((_, i) =>
      rig.scene.getObjectByName("link" + (i + 1)),
    );
    const rest = links.map((link) => link.quaternion.clone());
    const tip = rig.scene.getObjectByName("right_hand_index_sensor_link");
    const start = tip.getWorldPosition(new Vector3());
    for (const [i, angle] of homeAngles.entries()) {
      const angles = homeAngles.slice();
      angles[i] = rig.motion.limitAngle(homeAngles, i, angle + 8);
      assert.equal(angles[i], angle + 8);
      rig.pose(0, 0, 0, 0, 0, { angles });
      links.forEach((link, j) => {
        const local = rest[j].clone().invert().multiply(link.quaternion);
        assert.ok(Math.abs(local.x) + Math.abs(local.y) < 1e-8);
        assert.ok(
          Math.abs(local.z - (i === j ? Math.sin((4 * Math.PI) / 180) : 0)) <
            1e-8,
        );
      });
      assert.ok(tip.getWorldPosition(new Vector3()).distanceTo(start) > 1);
    }
  } finally {
    rig.dispose();
  }
});

test("Palm tracking stays within the model limits and the manual stops leave room for the hand", () => {
  const model = readModel("xarm/xarm7");
  const rig = createLabRobot({}, model, readModel("xhand/right"));
  try {
    const { follow, limitAngle, clear } = rig.motion;
    for (const x of [-1, -0.5, 0, 0.5, 1])
      for (const y of [-1, -0.5, 0, 0.5, 1]) {
        const angles = follow(x, y);
        assert.ok(clear(angles));
        angles.forEach((value, i) => {
          const { lower, upper } = model.links[i + 1];
          const radians = (value * Math.PI) / 180;
          assert.ok(radians >= lower && radians <= upper);
        });
      }
    for (const [i, range] of jointRanges.entries()) {
      for (const target of range) {
        const angles = homeAngles.slice();
        angles[i] = limitAngle(homeAngles, i, target);
        assert.notEqual(angles[i], homeAngles[i]);
        assert.ok(clear(angles));
        if (angles[i] !== target) {
          angles[i] += Math.sign(target - angles[i]);
          assert.equal(clear(angles), false);
        }
      }
    }
  } finally {
    rig.dispose();
  }
});

test("The right XHAND 1 stays seated through tracking, orbit, and wrist roll", () => {
  const rig = createLabRobot(
    {},
    readModel("xarm/xarm7"),
    readModel("xhand/right"),
  );
  try {
    const flange = rig.scene.getObjectByName("link7");
    const palm = flange.getObjectByName("right_hand_link");
    const tip = palm.getObjectByName("right_hand_index_sensor_link");
    const initial = tip.getWorldPosition(new Vector3());
    for (const side of [-1, 1]) {
      rig.pose(side, -side, 0, (side * Math.PI) / 2, 0.14, {
        angles: [9, 8, -2, 69, 10, 4, homeAngles[6] + side * 45],
      });
      assert.ok(tip.getWorldPosition(new Vector3()).distanceTo(initial) > 50);
      const center = flange.worldToLocal(palm.getWorldPosition(new Vector3()));
      assert.ok(center.distanceTo(new Vector3(0, 0, 0.007)) < 1e-8);
      const axis = flange.worldToLocal(
        palm.localToWorld(new Vector3(0, 0, 0.05)),
      );
      assert.ok(axis.distanceTo(new Vector3(0, 0, 0.057)) < 1e-8);
    }
  } finally {
    rig.dispose();
  }
});

for (const side of ["left", "right"]) {
  test("XHAND 1 " + side + " mesh and joint hierarchy", () => {
    const data = readModel("xhand/" + side);
    assert.equal(
      data.license,
      readFileSync(new URL("xhand/LICENSE", base), "utf8"),
    );
    assert.equal(data.side, side);
    const motors = data.links.filter((link) => link.joint);
    assert.equal(motors.length, 12);
    const { frame, setPose } = assembleXHand(data);
    for (const { name, parent } of data.links) {
      const link = frame.getObjectByName(name);
      assert.equal(link.parent, parent ? frame.getObjectByName(parent) : frame);
      const mesh = link.geometry;
      assert.ok(mesh.attributes.position.count > 0);
      assert.ok(mesh.attributes.normal.array.every(Number.isFinite));
      assert.ok(
        mesh.index.array.every((i) => i < mesh.attributes.position.count),
      );
    }
    for (const extreme of [-10, 10]) {
      setPose(motors.map(() => extreme));
      const limits = motors.map((j) => (extreme < 0 ? j.lower : j.upper));
      const expected = motors.map((j) =>
        frame.getObjectByName(j.name).quaternion.clone(),
      );
      setPose(limits);
      motors.forEach((j, i) =>
        assert.ok(frame.getObjectByName(j.name).quaternion.equals(expected[i])),
      );
    }
  });
}
