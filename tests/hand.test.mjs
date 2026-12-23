import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { Vector3 } from "three";
import { createHand } from "../src/robotics/hand.js";
import { assembleXHand } from "../src/robotics/xhand.js";

test("Each finger bends independently and keeps its three links connected", () => {
  const { root, pose } = createHand();
  const names = ["thumb", "index", "middle", "ring", "little"];
  const positions = (name) =>
    ["base", "middle", "tip", "end"].map((part) =>
      root.getObjectByName(name + "-" + part).getWorldPosition(new Vector3()),
    );
  const rest = names.map(positions);
  for (const [i, name] of names.entries()) {
    for (const value of [-1, 1]) {
      pose(0, 0, { [name]: value });
      for (const [j, other] of names.entries()) {
        const current = positions(other);
        if (i !== j) {
          assert.deepEqual(current, rest[j]);
          continue;
        }
        assert.ok(current[3].distanceTo(rest[j][3]) > 10);
        for (let k = 0; k < 3; k++)
          assert.ok(
            Math.abs(
              current[k].distanceTo(current[k + 1]) -
                rest[j][k].distanceTo(rest[j][k + 1]),
            ) < 1e-5,
          );
      }
    }
  }
});

for (const side of ["left", "right"]) {
  test("XHAND 1 " + side + " mesh and joint hierarchy", () => {
    const base = new URL("../src/assets/xhand/", import.meta.url);
    const data = JSON.parse(
      gunzipSync(readFileSync(new URL(side + ".bin", base))),
    );
    assert.equal(data.license, readFileSync(new URL("LICENSE", base), "utf8"));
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
