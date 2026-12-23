import * as T from "three";
import { gunzipSync } from "three/examples/jsm/libs/fflate.module.js";
import { roomLighting } from "./roomLighting.js";

// RobotEra XHAND1, MH2.25. The gzip bundles include the original MIT notice,
// joint origins, axes and limits, and the visual meshes in link coordinates.
export async function loadHand(side, signal) {
  const asset =
    side === "right"
      ? await import("../assets/xhand/right.bin?url")
      : await import("../assets/xhand/left.bin?url");
  const response = await fetch(asset.default, { signal });
  if (!response.ok) throw new Error("Hand model unavailable");
  const data = gunzipSync(new Uint8Array(await response.arrayBuffer()));
  return JSON.parse(new TextDecoder().decode(data));
}

function unpack(value, Type, stride) {
  const bytes = Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
  const a = new Type(bytes.buffer);
  // Quantized XYZ positions use 10 micron units. Indices wrap at 16 bits.
  for (let i = stride; i < a.length; i++) a[i] += a[i - stride];
  return a;
}

const poseAngles = {
  Open: [
    0.27, 0.15, 0.23, 0.068, 0.06, 0.11, 0.085, 0.13, 0.115, 0.165, 0.145, 0.18,
  ],
  Pinch: [1.05, 0.9, 0.425, 0.04, 0.94, 1.07, 0.37, 0.5, 0.49, 0.64, 0.6, 0.76],
  Grip: [1.45, 0.56, 1.05, 0.03, 1.58, 1.66, 1.63, 1.69, 1.67, 1.72, 1.7, 1.74],
};

export function assembleXHand(data) {
  const geometries = data.meshes.map(({ positions, indices }) => {
    const g = new T.BufferGeometry();
    const xyz = unpack(positions, Int16Array, 3);
    g.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Float32Array.from(xyz, (n) => n * 0.00001),
        3,
      ),
    );
    g.setIndex(new T.BufferAttribute(unpack(indices, Uint16Array, 1), 1));
    g.computeVertexNormals();
    return g;
  });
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
  return { frame, setPose };
}

export function mountXHand(canvas, data, initialPose, autoPlay, onPose, fail) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  const scene = new T.Scene();
  const env = roomLighting(renderer);
  scene.environment = env.texture;
  const camera = new T.OrthographicCamera(-0.15, 0.15, 0.12, -0.12, 0.01, 2);
  const rig = assembleXHand(data);
  scene.add(rig.frame);
  function lamp(color, intensity, x, y, z) {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(x, y, z);
    scene.add(light);
  }
  lamp(0xfff3e1, 2.15, -3, 4, 2);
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
    [0.025, -0.004, 0.009, black],
    [0.031, -0.009, 0.003, alloy],
    [0.051, -0.012, 0.004, black],
    [0.055, -0.015, 0.002, alloy],
    [0.055, -0.0165, 0.0012, signal],
    [0.056, -0.019, 0.004, black],
  ]) {
    const disk = new T.Mesh(new T.CylinderGeometry(r, r, h, 80), surface);
    disk.position.y = y;
    stand.add(disk);
  }
  const sign = data.side === "right" ? 1 : -1;
  let yaw = -sign * 0.48,
    pitch = 0.16,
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
  const sequence = ["Open", "Pinch", "Open", "Grip"];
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
      const phase = sequence[Math.floor(elapsed / 2.45) % sequence.length];
      if (requested !== phase) {
        requested = phase;
        onPose(phase);
      }
      targetYaw = -sign * (0.48 + 1.19 * (1 - Math.cos(elapsed * 0.59)));
    }
    const smooth = reduced.matches ? 1 : 1 - Math.exp(-16 * dt);
    yaw += (targetYaw - yaw) * smooth;
    pitch += (targetPitch - pitch) * smooth;
    // Finish the current path before taking a new one, so quick taps
    // never cut across an intermediate, physically obstructed position.
    if (progress === 1 && target !== requested) {
      from = target;
      target = requested;
      progress = 0;
    }
    progress = reduced.matches ? 1 : Math.min(1, progress + dt / 0.72);
    const t = T.MathUtils.smoothstep(progress, 0, 1);
    for (let i = 0; i < angles.length; i++) {
      angles[i] = T.MathUtils.lerp(
        poseAngles[from][i],
        poseAngles[target][i],
        t,
      );
    }
    // Give the thumb room to clear the index between pinch and power grip.
    if (from !== target && from !== "Open" && target !== "Open")
      angles[1] -= t * (1 - t);
    const moving =
      progress < 1 ||
      requested !== target ||
      Math.abs(targetYaw - yaw) + Math.abs(targetPitch - pitch) > 0.0001;
    rig.setPose(angles);
    camera.position.set(
      0.6 * Math.sin(yaw) * Math.cos(pitch) - sign * 0.018,
      0.09 + 0.6 * Math.sin(pitch),
      0.6 * Math.cos(yaw) * Math.cos(pitch) - 0.016,
    );
    camera.lookAt(-sign * 0.018, 0.09, -0.016);
    renderer.render(scene, camera);
    if (moving || playing) tick();
    else prev = 0;
  }
  function resize() {
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    const half = Math.max(0.136, 0.156 / Math.max(0.25, aspect));
    Object.assign(camera, {
      left: -half * aspect,
      right: half * aspect,
      top: half,
      bottom: -half,
    });
    camera.updateProjectionMatrix();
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
    choose(name) {
      playing = false;
      requested = name;
      tick();
    },
    play(active) {
      playing = active;
      if (active) {
        elapsed = 0;
        targetPitch = 0.16;
        yaw -= 2 * Math.PI * Math.round((yaw + sign * 0.48) / (2 * Math.PI));
      }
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
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((m) => {
        if (m.isMesh) {
          geometries.add(m.geometry);
          materials.add(m.material);
        }
      });
      for (const resource of [...geometries, ...materials]) resource.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
