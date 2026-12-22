import {
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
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
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from "three";

export function buildInspection() {
  const scene = new Scene();
  scene.background = new Color(0x030b10);
  scene.fog = new Fog(0x030d13, 19, 32);
  const focus = new Vector3(0.5, 3.3, 0);
  const camera = new PerspectiveCamera(26, 1.2, 0.1, 130);
  camera.position.set(5, 7, 16);
  camera.lookAt(focus);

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
  const boxCache = new Map();

  function roundedBox(w, h, d, r = Math.min(w, h) * 0.12) {
    const key = [w, h, d, r].join(",");
    if (boxCache.has(key)) return boxCache.get(key);
    const s = new Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2);
    s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r);
    s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2);
    s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r);
    s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const bevel = Math.min(0.025, d / 4, w / 8, h / 8);
    const geometry = new ExtrudeGeometry(s, {
      depth: d - 2 * bevel,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: bevel,
      bevelThickness: bevel,
      curveSegments: 3,
    });
    geometry.translate(0, 0, -d / 2 + bevel);
    geometry.computeVertexNormals();
    boxCache.set(key, geometry);
    return geometry;
  }

  function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
    const item = new Mesh(geometry, material);
    item.position.set(x, y, z);
    item.castShadow = true;
    item.receiveShadow = true;
    parent.add(item);
    return item;
  }

  function box(parent, w, h, d, material, x, y, z, bevel = true) {
    return mesh(
      parent,
      bevel ? roundedBox(w, h, d) : new BoxGeometry(w, h, d),
      material,
      x,
      y,
      z,
    );
  }

  function cylinder(
    parent,
    radius,
    height,
    material,
    x = 0,
    y = 0,
    z = 0,
    count = 40,
  ) {
    return mesh(
      parent,
      new CylinderGeometry(radius, radius, height, count, 1),
      material,
      x,
      y,
      z,
    );
  }

  function horizontalRing(parent, radius, tube, material, y) {
    const ring = mesh(
      parent,
      new TorusGeometry(radius, tube, 8, 64),
      material,
      0,
      y,
      0,
    );
    ring.rotation.x = Math.PI / 2;
    return ring;
  }

  function hinge(parent, radius = 0.58, depth = 0.98) {
    const motor = cylinder(parent, radius, depth, metal);
    motor.rotation.x = Math.PI / 2;
    for (const sign of [-1, 1]) {
      const cap = cylinder(
        parent,
        radius * 0.82,
        0.07,
        armor,
        0,
        0,
        sign * depth * 0.54,
      );
      cap.rotation.x = Math.PI / 2;
    }
    mesh(
      parent,
      new TorusGeometry(radius * 0.72, 0.027, 8, 48),
      edges,
      0,
      0,
      depth * 0.59,
    );
    for (let i = 0; i < 8; i++) {
      const angle = ((i + 0.5) * Math.PI) / 4;
      const screw = cylinder(
        parent,
        radius * 0.045,
        0.036,
        rubber,
        Math.cos(angle) * radius * 0.87,
        Math.sin(angle) * radius * 0.87,
        depth * 0.59,
        6,
      );
      screw.rotation.x = Math.PI / 2;
    }
    const shaft = cylinder(
      parent,
      radius * 0.26,
      0.045,
      metal,
      0,
      0,
      depth * 0.63,
      32,
    );
    shaft.rotation.x = Math.PI / 2;
    const glow = mesh(
      parent,
      new TorusGeometry(radius * 0.6, 0.012, 6, 36, Math.PI * 0.32),
      cyan,
      0,
      0,
      depth * 0.645,
    );
    glow.rotation.z = -0.6;
  }

  // A layered machined plinth: broad enough to ground the arm without hiding its silhouette.
  cylinder(root, 3.05, 0.22, rubber, 0, 0.02, 0, 64);
  cylinder(root, 2.86, 0.38, metal, 0, 0.29, 0, 64);
  cylinder(root, 2.58, 0.18, armor, 0, 0.57, 0, 64);
  horizontalRing(root, 2.86, 0.036, cyan, 0.36);
  horizontalRing(root, 2.32, 0.025, edges, 0.675);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    cylinder(
      root,
      0.065,
      0.055,
      edges,
      Math.cos(a) * 2.35,
      0.69,
      Math.sin(a) * 2.35,
      6,
    );
  }
  for (const x of [-1.98, 1.98]) {
    box(root, 0.45, 0.075, 0.11, amber, x, 0.39, 2.04, false);
  }
  cylinder(root, 1.15, 0.12, edges, 0, 0.77, 0);
  cylinder(root, 1.02, 0.92, metal, 0, 1.25, 0);
  horizontalRing(root, 1.025, 0.031, cyan, 1.56);
  horizontalRing(root, 1.027, 0.017, edges, 1.05);
  horizontalRing(root, 1.027, 0.022, rubber, 1.15);
  horizontalRing(root, 1.027, 0.015, edges, 1.26);
  cylinder(root, 0.86, 0.16, armor, 0, 1.8, 0);

  const yaw = new Group();
  yaw.position.y = 1.95;
  root.add(yaw);
  const shoulder = new Group();
  shoulder.rotation.z = -0.115;
  yaw.add(shoulder);
  hinge(shoulder, 0.67, 1.12);
  const upperLength = 4.0;
  box(shoulder, 1.08, 3.4, 0.97, armor, 0, upperLength / 2, 0);
  box(shoulder, 0.83, 2.8, 0.085, metal, 0, upperLength / 2, 0.535);
  box(shoulder, 0.045, 0.84, 0.035, cyan, -0.34, 2.2, 0.599, false);
  box(shoulder, 0.08, 0.24, 0.04, amber, 0.23, 2.13, 0.599, false);
  box(shoulder, 0.21, 2.15, 0.13, rubber, 0.62, 1.68, -0.28);

  const elbow = new Group();
  elbow.position.y = upperLength;
  elbow.rotation.z = 2.0;
  shoulder.add(elbow);
  hinge(elbow, 0.56, 1.02);
  const foreLength = 5.9;
  box(elbow, 0.93, 5.32, 0.87, armor, 0, foreLength / 2, 0);
  box(elbow, 0.7, 4.62, 0.07, metal, 0, foreLength / 2, 0.48);
  box(elbow, 0.048, 2.12, 0.035, cyan, 0.27, 2.9, 0.535, false);
  box(elbow, 0.075, 0.26, 0.035, amber, -0.2, 4.79, 0.535, false);
  for (const y of [1.04, 1.29, 4.02, 4.18]) {
    box(elbow, 1.005, 0.11, 0.96, metal, 0, y, 0);
    box(elbow, 0.975, 0.1, 0.055, armor, 0, y, 0.498);
    for (const s of [-1, 1]) {
      const stud = cylinder(elbow, 0.033, 0.04, rubber, s * 0.36, y, 0.546, 6);
      stud.rotation.x = Math.PI / 2;
    }
  }
  for (const side of [-1, 1]) {
    box(elbow, 0.145, 2.42, 0.54, metal, side * 0.492, 2.66, 0.04);
    for (let i = 0; i < 5; i++)
      box(
        elbow,
        0.18,
        0.039,
        0.25,
        rubber,
        side * 0.5,
        1.75 + i * 0.12,
        0.2,
        false,
      );
  }
  for (const side of [-1, 1]) {
    for (const y of [0.71, 5.13]) {
      const bolt = cylinder(
        elbow,
        0.047,
        0.04,
        edges,
        side * 0.32,
        y,
        0.555,
        6,
      );
      bolt.rotation.x = Math.PI / 2;
    }
  }

  // Two exposed cable runs follow the forearm; they are geometry, never a texture.
  for (const z of [-0.3, 0.3]) {
    const points = [
      new Vector3(0.47, 0.08, z),
      new Vector3(0.73, 0.72, z),
      new Vector3(0.72, 5.03, z),
      new Vector3(0.36, 5.74, z),
    ];
    mesh(
      elbow,
      new TubeGeometry(new CatmullRomCurve3(points), 24, 0.05, 6, false),
      rubber,
    );
  }

  const wrist = new Group();
  wrist.position.y = foreLength;
  wrist.rotation.z = 1.25;
  wrist.name = "inspection_wrist";
  elbow.add(wrist);
  hinge(wrist, 0.38, 0.78);
  box(wrist, 0.48, 0.68, 0.51, metal, 0, 0.49, 0);
  box(wrist, 0.045, 0.25, 0.03, cyan, 0.16, 0.5, 0.29, false);

  const hand = new Group();
  hand.name = "inspection_hand";
  hand.position.y = 0.9;
  hand.rotation.y = -0.14;
  hand.rotation.x = 0.14;
  hand.rotation.z = -0.25;
  hand.scale.setScalar(1.12);
  wrist.add(hand);
  box(hand, 1.12, 1.04, 0.4, armor, 0, 0.48, 0, true);
  box(hand, 0.78, 0.61, 0.035, metal, 0, 0.49, 0.227, true);
  box(hand, 0.44, 0.043, 0.025, cyan, 0, 0.61, 0.26, false);
  box(hand, 0.15, 0.043, 0.025, amber, 0.17, 0.35, 0.26, false);

  const fingerPivots = [];
  const fingerLengths = [1.12, 1.3, 1.19, 0.99];
  for (let i = 0; i < 4; i++) {
    const knuckle = new Group();
    knuckle.position.set(-0.42 + i * 0.28, 1.0, 0);
    knuckle.rotation.z = (i - 1.5) * -0.04;
    hand.add(knuckle);
    const lengths = [
      fingerLengths[i] * 0.41,
      fingerLengths[i] * 0.34,
      fingerLengths[i] * 0.25,
    ];
    let parent = knuckle;
    for (let j = 0; j < 3; j++) {
      const segment = new Group();
      segment.name = "finger-" + i + "-" + j;
      if (j > 0) segment.position.y = lengths[j - 1] + 0.06;
      segment.rotation.x = 0.21 + j * 0.12 + i * 0.023;
      parent.add(segment);
      const length = lengths[j];
      box(segment, 0.195, length, 0.23, armor, 0, length / 2 + 0.03, 0);
      box(
        segment,
        0.126,
        length * 0.62,
        0.024,
        rubber,
        0,
        length / 2 + 0.03,
        -0.139,
        false,
      );
      const pin = cylinder(segment, 0.089, 0.25, rubber, 0, 0.025, 0, 12);
      pin.rotation.z = Math.PI / 2;
      box(
        segment,
        0.105,
        length * 0.56,
        0.02,
        metal,
        0,
        length * 0.53,
        0.124,
        false,
      );
      if (j === 2)
        box(segment, 0.11, 0.11, 0.025, cyan, 0, length - 0.055, 0.138, false);
      fingerPivots.push({
        joint: segment,
        finger: i,
        phalanx: j,
        rest: segment.rotation.x,
        closed: [1.13, 1.5, 1.28][j],
      });
      parent = segment;
    }
  }
  const thumb = new Group();
  thumb.name = "thumb-base";
  thumb.position.set(-0.53, 0.45, 0.015);
  thumb.rotation.z = 0.9;
  thumb.rotation.x = -0.4;
  hand.add(thumb);
  box(thumb, 0.25, 0.47, 0.28, armor, 0, 0.235, 0);
  const thumbMiddle = new Group();
  thumbMiddle.name = "thumb-middle";
  thumbMiddle.position.y = 0.52;
  thumbMiddle.rotation.z = -0.16;
  thumb.add(thumbMiddle);
  box(thumbMiddle, 0.22, 0.32, 0.25, armor, 0, 0.16, 0);
  const thumbTip = new Group();
  thumbTip.name = "thumb-tip";
  thumbTip.position.y = 0.36;
  thumbMiddle.add(thumbTip);
  box(thumbTip, 0.2, 0.27, 0.23, armor, 0, 0.135, 0);
  box(thumbTip, 0.12, 0.09, 0.025, cyan, 0, 0.21, 0.14, false);

  // Mechanical detail is modeled, rather than painted onto a flat surface.
  for (const side of [-1, 1]) {
    for (const y of [0.34, 0.7]) {
      const bolt = cylinder(
        hand,
        0.035,
        0.035,
        rubber,
        side * 0.4,
        y,
        0.235,
        6,
      );
      bolt.rotation.x = Math.PI / 2;
    }
    for (let n = 0; n < 4; n++)
      box(
        shoulder,
        0.19,
        0.055,
        0.035,
        rubber,
        side * 0.25,
        0.77 + n * 0.13,
        0.595,
        false,
      );
    for (const y of [0.72, 2.69]) {
      const bolt = cylinder(
        shoulder,
        0.05,
        0.035,
        edges,
        side * 0.34,
        y,
        0.603,
        6,
      );
      bolt.rotation.x = Math.PI / 2;
    }
    const hoseCurve = new CatmullRomCurve3([
      new Vector3(side * 0.65, 0.1, -0.4),
      new Vector3(side * 0.83, 1.25, -0.5),
      new Vector3(side * 0.7, 3.1, -0.4),
      new Vector3(side * 0.35, 4.15, -0.22),
    ]);
    mesh(shoulder, new TubeGeometry(hoseCurve, 42, 0.065, 8, false), rubber);
  }
  for (let n = 0; n < 8; n++) {
    const y = 0.46 + n * 0.105;
    box(wrist, 0.57, 0.04, 0.61, rubber, 0, y, 0, false);
  }
  for (let n = 0; n < 16; n++) {
    const a = (n * Math.PI) / 8;
    const block = box(
      root,
      0.48,
      0.15,
      0.21,
      metal,
      Math.cos(a) * 2.77,
      0.45,
      Math.sin(a) * 2.77,
    );
    block.rotation.y = -a;
  }
  for (const side of [-1, 1]) {
    for (const z of [-1.62, 1.62])
      box(root, 0.46, 0.37, 0.41, metal, side * 1.62, 0.85, z);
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
    box(environment, 0.29, 10.2, 0.48, rubber, x, 5, -8.7, false);
    box(environment, 3.2, 0.045, 0.065, cyan, x + 1.65, 8.8, -8.4, false);
    box(environment, 0.3, 0.12, 0.065, amber, x + 0.33, 3.3, -8.35, false);
  }
  for (const z of [-5.8, -2.1, 1.6]) {
    box(environment, 7, 0.025, 0.038, cyan, 10, -0.08, z, false);
  }
  box(environment, 2.6, 0.9, 2.3, metal, 10, 0.35, -2.5);
  box(environment, 2.2, 0.06, 0.06, amber, 10, 0.74, -1.3, false);

  scene.add(new AmbientLight(0x6b8796, 0.23));
  scene.add(new HemisphereLight(0x779cbe, 0x071119, 0.72));
  const key = new DirectionalLight(0xd6e7f3, 3.1);
  key.position.set(-2, 10, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -11;
  key.shadow.camera.right = 11;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -8;
  key.shadow.bias = -0.001;
  key.shadow.normalBias = 0.025;
  scene.add(key);
  const rim = new DirectionalLight(0x20d1ef, 2.6);
  rim.position.set(-7, 5, -8);
  scene.add(rim);
  const cyanLight = new PointLight(0x12d6f1, 58, 22, 1.5);
  cyanLight.position.set(-3, 4, 5);
  scene.add(cyanLight);
  const amberLight = new PointLight(0xff852f, 55, 25, 1.6);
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

  function update(t, grip01 = 0) {
    const grip = MathUtils.clamp(Number(grip01) || 0, 0, 1);
    const flex = grip * grip * (3 - 2 * grip);
    yaw.rotation.y = -0.12 + Math.sin(t * 0.16) * 0.013;
    shoulder.rotation.z = -0.115 + Math.sin(t * 0.19) * 0.008;
    elbow.rotation.z = 2.0 + Math.sin(t * 0.2 + 0.6) * 0.008;
    wrist.rotation.z = 1.25 + Math.sin(t * 0.19 + 1.3) * 0.01;
    for (const finger of fingerPivots) {
      finger.joint.rotation.x = MathUtils.lerp(
        finger.rest,
        finger.closed,
        flex,
      );
    }
    thumb.rotation.z = MathUtils.lerp(0.9, 0.43, flex);
    thumb.rotation.x = MathUtils.lerp(-0.4, 0.54, flex);
    thumb.rotation.y = MathUtils.lerp(-0.12, 0.77, flex);
    thumbMiddle.rotation.x = MathUtils.lerp(0.12, 1.03, flex);
    thumbTip.rotation.x = MathUtils.lerp(0.12, 1.15, flex);
    dust.rotation.y = Math.sin(t * 0.04) * 0.07;
    cyanLight.intensity = 58 + Math.sin(t * 0.8) * 3;
  }
  update(0, 0);

  // Fit this close inspection view to a 1.2-aspect viewport, leaving room around fingertips.
  scene.updateMatrixWorld(true);
  const bound = new Box3().setFromObject(root);
  bound.getCenter(focus);
  focus.y += 0.12;
  const direction = new Vector3(-0.13, 0.085, 1).normalize();
  const corner = new Vector3();
  let distance = 18;
  for (let step = 0; step < 8; step++) {
    camera.position.copy(focus).addScaledVector(direction, distance);
    camera.lookAt(focus);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    let minX = Infinity,
      maxX = -Infinity,
      minY = Infinity,
      maxY = -Infinity;
    root.traverse((item) => {
      if (!item.isMesh) return;
      if (!item.geometry.boundingBox) item.geometry.computeBoundingBox();
      const b = item.geometry.boundingBox;
      for (const x of [b.min.x, b.max.x])
        for (const y of [b.min.y, b.max.y])
          for (const z of [b.min.z, b.max.z]) {
            const point = corner
              .set(x, y, z)
              .applyMatrix4(item.matrixWorld)
              .project(camera);
            minX = Math.min(minX, point.x);
            maxX = Math.max(maxX, point.x);
            minY = Math.min(minY, point.y);
            maxY = Math.max(maxY, point.y);
          }
    });
    const scale = Math.max((maxX - minX) / 1.7, (maxY - minY) / 1.7);
    const centerX = (maxX + minX) / 2;
    const centerY = (maxY + minY) / 2;
    const halfHeight = distance * Math.tan(MathUtils.degToRad(camera.fov / 2));
    focus.addScaledVector(
      new Vector3(1, 0, 0).applyQuaternion(camera.quaternion),
      centerX * halfHeight * camera.aspect,
    );
    focus.addScaledVector(
      new Vector3(0, 1, 0).applyQuaternion(camera.quaternion),
      centerY * halfHeight,
    );
    if (
      Math.abs(scale - 1) < 0.003 &&
      Math.abs(centerX) + Math.abs(centerY) < 0.006
    )
      break;
    distance *= scale;
  }
  camera.position.copy(focus).addScaledVector(direction, distance);
  camera.lookAt(focus);
  camera.updateMatrixWorld(true);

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

  return { scene, camera, focus, update, dispose };
}
