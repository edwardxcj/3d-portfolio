import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import {
  MathUtils,
  OrthographicCamera,
  PerspectiveCamera,
  Vector3,
} from "three";
import { createArmDrag } from "../src/robotics/armDrag.js";
import { createArmMotion } from "../src/robotics/armMotion.js";
import { homeAngles, jointRanges } from "../src/robotics/homeMotion.js";
import { assembleArm } from "../src/robotics/xarm.js";
import { poseAngles } from "../src/robotics/xhand.js";

const assets = new URL("../src/assets/", import.meta.url);
const model = (name) =>
  JSON.parse(gunzipSync(readFileSync(new URL(name + ".bin", assets))));
const arm = model("xarm/xarm7");
const right = model("xhand/right");
const rect = { left: 120, top: 45, width: 800, height: 600 };
const canvas = { getBoundingClientRect: () => rect };

for (const camera of [
  new PerspectiveCamera(32, rect.width / rect.height, 0.01, 10),
  new OrthographicCamera(-0.8, 0.8, 0.6, -0.6, 0.01, 10),
]) {
  test(
    camera.type +
      " drags the palm and elbow within joint limits with a fixed base",
    () => {
      const robot = assembleArm(arm, right);
      robot.hand.setPose(poseAngles.Open);
      robot.frame.updateMatrixWorld(true);
      camera.position.set(-0.26, 0.55, 2);
      camera.lookAt(-0.26, 0.31, 0);
      camera.updateMatrixWorld();
      const drag = createArmDrag(robot, camera, arm);
      const motion = createArmMotion(arm);
      const base = robot.frame.getObjectByName("link_base");
      const anchor = base.matrixWorld.clone();
      function checkLimits() {
        robot.frame.updateMatrixWorld(true);
        assert.deepEqual(base.matrixWorld, anchor);
        assert.ok(motion.clear(robot.degrees));
        robot.degrees.forEach((angle, i) => {
          const [min, max] = jointRanges[i];
          const { lower, upper } = arm.links[i + 1];
          const q = MathUtils.degToRad(angle);
          assert.ok(angle >= min - 1e-8 && angle <= max + 1e-8);
          assert.ok(q >= lower - 1e-8 && q <= upper + 1e-8);
        });
      }

      const background = { clientX: rect.left + 1, clientY: rect.top + 1 };
      assert.equal(drag.start(background, canvas), false);
      for (const name of ["right_hand_link", "link3"]) {
        const part = base.getObjectByName(name);
        const local = new Vector3(0, 0, name === "link3" ? 0 : 0.068);
        const project = () => part.localToWorld(local.clone()).project(camera);
        const start = project();
        const clientX = rect.left + ((start.x + 1) * rect.width) / 2;
        const clientY = rect.top + ((1 - start.y) * rect.height) / 2;
        assert.equal(drag.start({ clientX, clientY }, canvas), true, name);
        for (let i = 1; i <= 10; i++) {
          drag.move({ clientX: clientX + 2 * i, clientY: clientY - i });
          checkLimits();
        }
        // An upward drag goes towards positive Y in camera space.
        const delta = project().sub(start);
        assert.ok(delta.x > 0.01 && delta.y > 0.01, name);
        drag.move(background);
        checkLimits();
        drag.end();
        const released = robot.degrees.slice();
        drag.move({ clientX, clientY });
        assert.deepEqual(robot.degrees, released);
        drag.reset();
        homeAngles.forEach((angle, i) =>
          assert.ok(Math.abs(robot.degrees[i] - angle) < 1e-8),
        );
        assert.ok(project().distanceTo(start) < 1e-8);
      }
    },
  );
}
