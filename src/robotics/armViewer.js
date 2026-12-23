import * as T from "three";
import { roomLighting } from "./roomLighting.js";
import { poseAngles, setGripAngles } from "./xhand.js";
import { assembleArm } from "./xarm.js";
import { createArmDrag } from "./armDrag.js";

function gesture(angles, from, to, t) {
  if (from !== to && from !== "Pinch" && to !== "Pinch") {
    setGripAngles(angles, to === "Grip" ? t : 1 - t);
    return;
  }
  for (let i = 0; i < angles.length; i++) {
    angles[i] = T.MathUtils.lerp(poseAngles[from][i], poseAngles[to][i], t);
  }
  // Give the thumb room to clear the index between pinch and power grip.
  if (from !== to && from !== "Open" && to !== "Open") angles[1] -= t * (1 - t);
}

// Measure the hand's range once in wrist space. Curling the fingers should
// never shift the camera, including in the close-up.
function createFraming(camera, rig, stand) {
  const view = new T.Matrix4(),
    bounds = new T.Box3();
  const full = new T.Box3(),
    detail = new T.Box3();
  const point = new T.Vector3(),
    focus = new T.Vector3();
  const meshes = [],
    digits = new Set();
  rig.hand.frame.traverse((obj) => {
    if (obj.isMesh) digits.add(obj);
  });
  for (const group of [rig.frame, stand]) {
    group.traverse((obj) => {
      if (!obj.isMesh) return;
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      if (!digits.has(obj)) meshes.push(obj);
    });
  }
  const wrist = rig.hand.frame;
  const samples = [];
  const wristInverse = new T.Matrix4();
  const handView = new T.Matrix4();
  const sample = [...poseAngles.Open];
  for (const [from, to] of [
    ["Open", "Grip"],
    ["Grip", "Pinch"],
    ["Pinch", "Open"],
  ]) {
    for (const t of [0, 0.5]) {
      gesture(sample, from, to, t);
      rig.hand.setPose(sample);
      wrist.updateWorldMatrix(true, true);
      wristInverse.copy(wrist.matrixWorld).invert();
      for (const mesh of digits) {
        samples.push({
          transform: new T.Matrix4().multiplyMatrices(
            wristInverse,
            mesh.matrixWorld,
          ),
          box: mesh.geometry.boundingBox,
        });
      }
    }
  }
  rig.hand.setPose(poseAngles.Open);
  return (yaw, pitch, zoom, aspect, checkOnly = false) => {
    camera.rotation.set(-pitch, yaw, 0, "YXZ");
    camera.position.set(0, 0, 2).applyQuaternion(camera.quaternion);
    camera.updateMatrixWorld();
    rig.frame.updateMatrixWorld(true);
    stand.updateMatrixWorld(true);
    handView.multiplyMatrices(camera.matrixWorldInverse, wrist.matrixWorld);
    detail.makeEmpty();
    for (const { transform, box } of samples) {
      view.multiplyMatrices(handView, transform);
      detail.union(bounds.copy(box).applyMatrix4(view));
    }
    full.copy(detail);
    for (const mesh of meshes) {
      view.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
      bounds.copy(mesh.geometry.boundingBox).applyMatrix4(view);
      full.union(bounds);
    }
    if (checkOnly) {
      return (
        full.min.x >= camera.left &&
        full.max.x <= camera.right &&
        full.min.y >= camera.bottom &&
        full.max.y <= camera.top
      );
    }
    // Anchor the base as the robot reaches. Widen the view only when
    // manual orbit or a narrow viewport would clip the links.
    const center = point.set(-0.26 * Math.cos(yaw), 0.32, 0);
    const width = Math.max(0.44, center.x - full.min.x, full.max.x - center.x);
    const height = Math.max(
      0.388,
      center.y - full.min.y,
      full.max.y - center.y,
    );
    const wholeArm = 1.035 * Math.max(width / aspect, height);
    const closeUp =
      0.59 *
      Math.max(
        (detail.max.x - detail.min.x) / aspect,
        detail.max.y - detail.min.y,
        0.2,
      );
    const half = T.MathUtils.lerp(wholeArm, closeUp, zoom);
    center.lerp(detail.getCenter(focus), zoom);
    camera.left = center.x - half * aspect;
    camera.right = center.x + half * aspect;
    camera.top = center.y + half;
    camera.bottom = center.y - half;
    camera.updateProjectionMatrix();
  };
}

export function mountArmViewer(
  canvas,
  armData,
  data,
  initialPose,
  autoPlay,
  onPose,
  fail,
) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.94;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  const env = roomLighting(renderer);
  scene.environment = env.texture;
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 5);
  const rig = assembleArm(armData, data);
  const dragArm = createArmDrag(rig, camera, armData);
  scene.add(rig.frame);
  function lamp(color, intensity, x, y, z) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
    return light;
  }
  const key = lamp(0xfff3e1, 2.7, -2, 3, 2.5);
  key.castShadow = true;
  key.target.position.set(-0.22, 0.3, 0.1);
  scene.add(key.target);
  Object.assign(key.shadow.camera, {
    left: -0.66,
    right: 0.66,
    top: 0.66,
    bottom: -0.66,
    near: 2,
    far: 6,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.0008;
  key.shadow.bias = -0.00015;
  lamp(0x34e9ff, 4, 3, 1, -2);
  lamp(0x9edff5, 1.05, 0, 3, -3);
  lamp(0x85b8ff, 1.75, -2, 1, -3);
  lamp(0xff9754, 0.85, -1, -2, 0.8);
  const stand = new T.Group();
  scene.add(stand);
  const alloy = new T.MeshStandardMaterial({
    metalness: 0.83,
    roughness: 0.29,
    color: 0x364552,
  });
  const black = new T.MeshStandardMaterial({
    metalness: 0.62,
    roughness: 0.36,
    color: 0x10181e,
  });
  const signal = new T.MeshBasicMaterial({
    color: 0x47eff8,
    toneMapped: false,
  });
  for (const [r, y, h, surface] of [
    [0.033, -0.004, 0.009, black],
    [0.039, -0.009, 0.003, alloy],
    [0.051, -0.012, 0.004, black],
    [0.055, -0.015, 0.002, alloy],
    [0.055, -0.0165, 0.0012, signal],
    [0.056, -0.019, 0.004, black],
  ]) {
    const disk = new T.Mesh(new T.CylinderGeometry(r, r, h, 80), surface);
    disk.position.y = y;
    disk.receiveShadow = true;
    stand.add(disk);
  }
  stand.scale.setScalar(2.1);
  let fit = createFraming(camera, rig, stand);
  let reframe = true;
  let zoom = 0,
    targetZoom = 0,
    aspect = 1;
  let yaw = -0.13,
    pitch = 0.17,
    targetYaw = yaw,
    targetPitch = pitch;
  const angles = [...poseAngles[initialPose]];
  let from = initialPose,
    progress = 1,
    requested = initialPose;
  let target = initialPose,
    playing = autoPlay,
    elapsed = 0,
    frame = 0,
    prev = 0,
    visible = false,
    disposed = false;
  const sequence = ["Open", "Pinch", "Grip", "Pinch"];
  const tick = () => {
    if (!frame && visible && !document.hidden && !disposed)
      frame = requestAnimationFrame(draw);
  };
  function draw(now) {
    frame = 0;
    if (!visible || disposed) return;
    const dt = prev
      ? Math.max(0.001, Math.min(0.055, (now - prev) / 1000))
      : 1 / 60;
    prev = now;
    if (playing) {
      elapsed += dt;
      const phase = sequence[Math.floor(elapsed / 3.15) % sequence.length];
      if (requested !== phase) {
        requested = phase;
        onPose(phase);
      }
    }
    const smooth = reduced.matches ? 1 : 1 - Math.exp(-16 * dt);
    const adjusting =
      targetYaw !== yaw || targetPitch !== pitch || targetZoom !== zoom;
    yaw += (targetYaw - yaw) * smooth;
    pitch += (targetPitch - pitch) * smooth;
    zoom += (targetZoom - zoom) * (reduced.matches ? 1 : 1 - Math.exp(-9 * dt));
    if (Math.abs(targetYaw - yaw) < 0.0001) yaw = targetYaw;
    if (Math.abs(targetPitch - pitch) < 0.0001) pitch = targetPitch;
    if (Math.abs(targetZoom - zoom) < 0.0001) zoom = targetZoom;
    // Finish the current path before taking a new one, so quick taps
    // never cut across an intermediate, physically obstructed position.
    if (progress === 1 && target !== requested) {
      from = target;
      target = requested;
      progress = 0;
    }
    progress = reduced.matches ? 1 : Math.min(1, progress + dt / 1.36);
    gesture(angles, from, target, T.MathUtils.smoothstep(progress, 0, 1));
    rig.hand.setPose(angles);
    if (reframe || adjusting) fit(yaw, pitch, zoom, aspect);
    reframe = false;
    renderer.render(scene, camera);
    if (adjusting || progress < 1 || requested !== target || playing) tick();
    else prev = 0;
  }
  function resize() {
    reframe = true;
    aspect = Math.max(
      0.1,
      canvas.clientWidth / Math.max(1, canvas.clientHeight),
    );
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    tick();
  }
  function activity() {
    prev = 0;
    tick();
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    activity();
  });
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", activity);
  canvas.addEventListener("webglcontextlost", fail);
  resize();
  return {
    swapHand(model) {
      const old = rig.hand.frame;
      rig.replaceHand(model);
      disposeMeshes(old);
      fit = createFraming(camera, rig, stand);
      reframe = true;
      tick();
    },
    focusHand(active) {
      targetZoom = active ? 1 : 0;
      tick();
    },
    choose(name) {
      playing = false;
      requested = name;
      tick();
    },
    play(active) {
      playing = active;
      if (active) elapsed = 0;
      tick();
    },
    startDrag(event) {
      playing = false;
      if (targetZoom || zoom || !dragArm.start(event, canvas)) return false;
      targetYaw = yaw;
      targetPitch = pitch;
      return true;
    },
    moveDrag(event) {
      const previous = rig.degrees.slice();
      if (!dragArm.move(event)) return;
      // Keep the base fixed and leave room even for the extended fingers.
      if (!fit(yaw, pitch, zoom, aspect, true)) {
        rig.setJoints(previous.map(T.MathUtils.degToRad));
      }
      tick();
    },
    endDrag() {
      dragArm.end();
    },
    reset() {
      dragArm.reset();
      reframe = true;
      yaw = targetYaw = -0.13;
      pitch = targetPitch = 0.17;
      tick();
    },
    turn(x, y) {
      playing = false;
      targetYaw += x;
      targetPitch = T.MathUtils.clamp(targetPitch + y, -0.68, 0.95);
      tick();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", activity);
      canvas.removeEventListener("webglcontextlost", fail);
      disposeMeshes(scene);
      key.shadow.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}

function disposeMeshes(object) {
  const geometries = new Set(),
    materials = new Set();
  object.traverse((m) => {
    if (m.isMesh) {
      geometries.add(m.geometry);
      materials.add(m.material);
    }
  });
  for (const resource of [...geometries, ...materials]) resource.dispose();
}
