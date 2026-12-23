import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  GridHelper,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  Vector3,
} from "three";
import { assembleArm } from "./xarm.js";
import { poseAngles, setGripAngles } from "./xhand.js";

export function buildInspection(armData, handData) {
  const scene = new Scene();
  scene.background = new Color(0x030b10);
  scene.fog = new Fog(0x030d13, 23, 35);
  const camera = new PerspectiveCamera(26, 1.2, 0.1, 130);
  const robot = assembleArm(armData, handData);
  const root = new Group();
  root.name = "inspection_robot";
  root.position.x = 2.6;
  scene.add(root);

  const metal = new MeshStandardMaterial({
    color: 0x20292f,
    roughness: 0.3,
    metalness: 0.88,
    envMapIntensity: 1.05,
  });
  const armor = new MeshStandardMaterial({
    color: 0x56616b,
    roughness: 0.27,
    metalness: 0.9,
    envMapIntensity: 1.15,
  });
  const edges = new MeshStandardMaterial({
    color: 0x8796a2,
    roughness: 0.24,
    metalness: 0.92,
  });
  const rubber = new MeshStandardMaterial({
    color: 0x080d12,
    roughness: 0.82,
    metalness: 0.2,
  });
  const cyan = new MeshBasicMaterial({ color: 0x22faff, toneMapped: false });
  const amber = new MeshBasicMaterial({ color: 0xff9937, toneMapped: false });
  const darkFloor = new MeshStandardMaterial({
    color: 0x091015,
    roughness: 0.42,
    metalness: 0.69,
    envMapIntensity: 0.14,
  });
  function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const item = new Mesh(geometry, material);
    item.position.set(x, y, z);
    item.castShadow = true;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  }

  function box(parent, w, h, d, material, x, y, z) {
    return mesh(parent, new BoxGeometry(w, h, d), material, x, y, z);
  }

  // Raise the complete metre-scale assembly onto the lab's display mount.
  const pedestal = new Group();
  root.add(pedestal, robot.frame);
  robot.frame.scale.setScalar(10);
  robot.frame.position.y = 0.51;
  for (const [radius, y, h, surface] of [
    [1.22, -0.005, 0.25, rubber],
    [1.19, 0.135, 0.03, cyan],
    [1.19, 0.22, 0.14, metal],
    [1.12, 0.315, 0.05, armor],
    [0.82, 0.415, 0.15, metal],
    [0.76, 0.5, 0.02, edges],
  ]) {
    mesh(pedestal, new CylinderGeometry(radius, radius, h, 80), surface, 0, y);
  }

  const floor = mesh(
    scene,
    new PlaneGeometry(110, 100),
    darkFloor,
    0,
    -0.13,
    0,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;
  const grid = new GridHelper(66, 44, 0x18343b, 0x112126);
  grid.position.y = -0.115;
  grid.material.transparent = true;
  grid.material.opacity = 0.48;
  scene.add(grid);
  // Repeating industrial rails add parallax without competing with the hero object.
  const environment = new Group();
  scene.add(environment);
  for (const x of [-5, 2, 9, 16]) {
    box(environment, 0.29, 10.2, 0.48, rubber, x, 5, -8.7);
    box(environment, 3.2, 0.045, 0.065, cyan, x + 1.65, 8.8, -8.4);
    box(environment, 0.3, 0.12, 0.065, amber, x + 0.33, 3.3, -8.35);
  }
  for (const z of [-5.8, -2.1, 1.6]) {
    box(environment, 7, 0.025, 0.038, cyan, 10, -0.08, z);
  }
  box(environment, 2.6, 0.9, 2.3, metal, 10, 0.35, -2.5);
  box(environment, 2.2, 0.06, 0.06, amber, 10, 0.74, -1.3);

  scene.add(new AmbientLight(0x6b8796, 0.23));
  scene.add(new HemisphereLight(0x779cbe, 0x071119, 0.72));
  const key = new DirectionalLight(0xfff4e6, 2.65);
  key.position.set(-2, 10, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -4;
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.bias = -0.00015;
  key.shadow.normalBias = 0.008;
  scene.add(key);
  const rim = new DirectionalLight(0x20d1ef, 2.6);
  rim.position.set(-7, 5, -8);
  scene.add(rim);
  const cyanLight = new PointLight(0x12d6f1, 16, 22, 1.5);
  cyanLight.position.set(-3, 4, 5);
  scene.add(cyanLight);
  const amberLight = new PointLight(0xff852f, 32, 25, 1.6);
  amberLight.position.set(9, 5, -5);
  scene.add(amberLight);

  // Seeded, sparse dust provides depth and stays deterministic across previews.
  let seed = 9173;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const positions = new Float32Array(65 * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (random() - 0.5) * 26;
    positions[i + 1] = random() * 10 + 0.5;
    positions[i + 2] = (random() - 0.5) * 20;
  }
  const dustGeometry = new BufferGeometry();
  dustGeometry.setAttribute("position", new BufferAttribute(positions, 3));
  const dust = new Points(
    dustGeometry,
    new PointsMaterial({
      color: 0x7de8e8,
      size: 0.024,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  );
  scene.add(dust);

  const angles = [...poseAngles.Open];
  function pose(grip) {
    setGripAngles(angles, grip);
    robot.hand.setPose(angles);
  }

  // Frame the whole gesture so the camera stays still as the grip changes.
  const points = [];
  const focus = new Vector3();
  let measured;
  function measure() {
    points.length = 0;
    for (const grip of [0, 0.5, 1]) {
      pose(grip);
      root.updateMatrixWorld(true);
      root.traverse((item) => {
        if (!item.isMesh) return;
        if (!item.geometry.boundingBox) item.geometry.computeBoundingBox();
        const { min, max } = item.geometry.boundingBox;
        for (const x of [min.x, max.x])
          for (const y of [min.y, max.y])
            for (const z of [min.z, max.z])
              points.push(new Vector3(x, y, z).applyMatrix4(item.matrixWorld));
      });
    }
    new Box3().setFromPoints(points).getCenter(focus);
    for (const point of points) point.sub(focus);
    measured = robot.degrees.slice();
  }
  const local = new Vector3();
  const inverse = camera.quaternion.clone();
  let lastTheta, lastPhi, lastAspect;
  function frameCamera({ theta, phi }) {
    if (theta === lastTheta && phi === lastPhi && lastAspect === camera.aspect)
      return;
    // Re-fit a new reach only when the user orbits or resizes. The
    // camera remains locked while they drag the arm or change the grip.
    if (!measured || measured.some((v, i) => v !== robot.degrees[i])) measure();
    lastTheta = theta;
    lastPhi = phi;
    lastAspect = camera.aspect;
    camera.rotation.set(phi - Math.PI / 2, theta, 0, "YXZ");
    inverse.copy(camera.quaternion).invert();
    const slope = Math.tan(MathUtils.degToRad(camera.fov / 2)) * 0.86;
    let radius = 0;
    for (const point of points) {
      local.copy(point).applyQuaternion(inverse);
      const extent = Math.max(
        Math.abs(local.x) / camera.aspect,
        Math.abs(local.y),
      );
      radius = Math.max(radius, local.z + extent / slope);
    }
    camera.position.setFromSphericalCoords(radius, phi, theta).add(focus);
    // Keep the lab rails behind the arm at every viewing angle.
    environment.rotation.y = theta;
    scene.fog.near = radius + 5;
    scene.fog.far = radius + 15;
  }

  function update(t, grip01, orbit) {
    const grip = MathUtils.smoothstep(grip01, 0, 1);
    frameCamera(orbit);
    pose(grip);
    dust.rotation.y = Math.sin(t * 0.04) * 0.07;
    cyanLight.intensity = 16 + Math.sin(t * 0.8) * 1.5;
  }

  function dispose() {
    const geometries = new Set();
    const materials = new Set();
    scene.traverse((item) => {
      if (item.geometry) geometries.add(item.geometry);
      if (item.material)
        for (const m of Array.isArray(item.material)
          ? item.material
          : [item.material])
          materials.add(m);
    });
    key.shadow.dispose();
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }

  return {
    scene,
    camera,
    update,
    dispose,
    robot,
    resetView() {
      lastTheta = undefined;
    },
  };
}
