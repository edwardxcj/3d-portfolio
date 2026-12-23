import { MathUtils, Matrix4, Raycaster, Vector2, Vector3 } from "three";
import { createArmMotion } from "./armMotion.js";
import { homeAngles } from "./homeMotion.js";

// The homepage canvas uses object-fit: cover. Pick in the actual rendered
// image, including the part cropped off the screen in portrait view.
function imageRect(canvas) {
  const rect = canvas.getBoundingClientRect();
  if (!canvas.width || !canvas.height) return rect;
  const style = getComputedStyle(canvas);
  if (style.objectFit !== "cover") return rect;
  const [x, y] = style.objectPosition.split(" ").map(parseFloat);
  const scale = Math.max(
    rect.width / canvas.width,
    rect.height / canvas.height,
  );
  const width = canvas.width * scale;
  const height = canvas.height * scale;
  return {
    left: rect.left + ((rect.width - width) * x) / 100,
    top: rect.top + ((rect.height - height) * y) / 100,
    width,
    height,
  };
}

export function createArmDrag(
  robot,
  camera,
  armData,
  motion = createArmMotion(armData),
  left = -0.96,
) {
  const picker = new Raycaster();
  const point = new Vector2(),
    offset = new Vector2();
  const anchor = new Vector3();
  const inverse = new Matrix4();
  const clip = new Matrix4();
  const projected = new Vector3();
  const links = homeAngles.map((_, i) =>
    robot.frame.getObjectByName("link" + (i + 1)),
  );
  let link = 0,
    rect;

  function pick(event) {
    point.set(
      ((event.clientX - rect.left) * 2) / rect.width - 1,
      1 - ((event.clientY - rect.top) * 2) / rect.height,
    );
    picker.setFromCamera(point.add(offset), camera);
  }

  function start(event, canvas) {
    link = 0;
    offset.set(0, 0);
    rect = imageRect(canvas);
    if (!rect.width || !rect.height) return false;
    robot.frame.updateWorldMatrix(true, true);
    camera.updateMatrixWorld();
    pick(event);
    const hit = picker.intersectObject(robot.frame, true)[0];
    if (!hit) return false;
    for (let part = hit.object; part && !link; part = part.parent) {
      link = links.indexOf(part) + 1;
    }
    if (!link) return false;
    // Near the shoulder, use the elbow for leverage. A point on the base
    // axis itself would be stationary for every rotation of the bearing.
    if (link < 3) {
      link = 3;
      links[3].getWorldPosition(anchor);
      projected.copy(anchor).project(camera);
      offset.set(projected.x - point.x, projected.y - point.y);
    } else anchor.copy(hit.point);
    links[link - 1].worldToLocal(anchor);
    inverse.copy(robot.frame.matrixWorld).invert();
    clip
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(robot.frame.matrixWorld);
    return true;
  }
  // Protect the reach of the open fingers even when dragging a closed fist.
  function visible(frame, x = 0, y = 0, z = 0) {
    projected.set(x, y, z).applyMatrix4(frame).applyMatrix4(clip);
    return (
      projected.x >= left &&
      projected.x <= 0.96 &&
      Math.abs(projected.y) <= 0.92
    );
  }
  function inView(frames) {
    for (let i = 3; i <= 7; i++) {
      if (!visible(frames[i])) return false;
    }
    const tool = frames[7];
    return (
      visible(tool, 0.025, -0.046, 0.21) &&
      visible(tool, 0.025, 0.046, 0.21) &&
      visible(tool, 0.085, 0.095, 0.09) &&
      visible(tool, 0.085, -0.095, 0.09)
    );
  }
  function move(event) {
    if (!link) return false;
    pick(event);
    const ray = picker.ray.applyMatrix4(inverse);
    const q = motion.drag(robot.degrees, link, anchor, ray, inView);
    robot.setJoints(q.map(MathUtils.degToRad));
    return true;
  }
  function end() {
    link = 0;
  }
  function reset() {
    end();
    robot.setJoints(homeAngles.map(MathUtils.degToRad));
  }
  return { start, move, end, reset };
}
