import * as T from "three";
import { createHand } from "./hand.js";
import { solveIK } from "./solveIK.js";
import { casingMaterial, mountTurntable } from "./turntable.js";

export function createLabRobot(source, empty) {
  const W = 1672,
    H = 941;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(0, W, H, 0, 0.5, 2700);
  camera.position.z = 1400;
  const px = (x, y, z) => new T.Vector3(x, H - y, z);
  const point = (parent, x, y, z) =>
    px(x, y, z).sub(parent.userData.origin || new T.Vector3());
  function pivot(parent, x, y, z) {
    const node = new T.Group();
    node.userData.origin = px(x, y, z);
    node.position.copy(point(parent, x, y, z));
    parent.add(node);
    return node;
  }
  const makeTexture = (img) => {
    const tex = new T.Texture(img);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };
  const albedo = makeTexture(source),
    room = makeTexture(empty);
  const cursor = new T.Vector3();
  const orbit = new T.Vector3(0, 1407, 1);
  const uniforms = {
    orbit: { value: orbit },
    photo: {
      value: albedo,
    },
    backgroundMap: {
      value: room,
    },
    inputPose: {
      value: cursor,
    },
  };
  const vertexShader = `
    varying vec2 uv0;
    varying vec3 world;
    varying vec3 n;
    void main(){
      uv0=uv;
      world=(modelMatrix*vec4(position,1.)).xyz;
      n=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix * viewMatrix * vec4(world,1.);
    }`;
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(W, H),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: `
    uniform sampler2D backgroundMap;
    uniform vec3 inputPose, orbit;
    varying vec2 uv0;
    void main(){
      vec2 p=vec2(uv0.x,1.-uv0.y)*vec2(1672.,941.);
      // The equipment on the back wall shifts less than the spindle.
      float farWall = 1. - smoothstep(450.,619.,p.y);
      vec2 offset=vec2((1407.-orbit.y)*.000036+inputPose.x*.003,inputPose.y*.002);
      vec2 offsetUV=uv0+offset*farWall*4.*uv0*(1.-uv0);
      vec3 lab=texture2D(backgroundMap,offsetUV).rgb;
      // Replace the photographed pedestal with the revolving spindle. Reveal
      // an extension of the bare wall where it used to stand.
      float mask=smoothstep(1090.,1150.,p.x)*smoothstep(615.,647.,p.y);
      vec2 bare=vec2(uv0.x,1.-(618.+(p.y-618.)*.22)/941.);
      float fade=1.-smoothstep(700.,718.,p.y);
      vec3 color=mix(lab,texture2D(backgroundMap,bare).rgb,mask*fade);
      vec2 foot=(p-vec2(orbit.y,705.))/vec2(246.*orbit.z,17.);
      float pool=exp(-foot.y*foot.y)*exp(-pow(abs(foot.x),6.));
      color*=1.-.68*pool;
      color+=vec3(.013,.16,.165)*orbit.x*exp(-abs(foot.y-.91))*exp(-foot.x*foot.x*1.7);
      vec2 light=(p-vec2(837.+128.*inputPose.x,727.+19.*inputPose.y))/vec2(131.,26.);
      color+=vec3(.012,.044,.051)*exp(-dot(light,light))*inputPose.z*max(.0,.52+.5*inputPose.y);
      gl_FragColor=vec4(color,1.);
    }`,
    }),
  );
  // The fingertips travel nearly 800 units behind the pivot on their
  // far pass. Keep the lab behind the full swept volume.
  backdrop.position.set(W / 2, H / 2, -1050);
  scene.add(backdrop);
  const face = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    side: T.DoubleSide,
    fragmentShader: `
    uniform sampler2D photo;
    uniform vec3 inputPose, orbit;
    varying vec3 n;
    varying vec2 uv0;
    varying vec3 world;
    void main(){
      vec3 c=texture2D(photo,uv0).rgb;
      vec3 nn=normalize(n);
      vec3 toLight=normalize(vec3(885.+inputPose.x*510.,800.-inputPose.y*390.,470.)-world);
      float diffuse=max(0.,dot(nn,toLight));
      vec3 h=normalize(toLight+vec3(0.,0.,1.));
      float highlight=pow(max(0.,dot(nn,h)),53.);
      float edge=1.-max(0.,nn.z);
      float bright=smoothstep(.025,.25,dot(c,vec3(.22,.63,.15)));
      vec3 refl=mix(vec3(.2,.77,.95),vec3(.9,.96,1.),bright);
      vec3 light=refl*(highlight*(.035+.085*bright)+edge*edge*.17);
      float facing=clamp(nn.z,0.,1.);
      float fill=mix(1.,.58+.42*facing,orbit.x);
      c*=fill;
      c+=max(inputPose.z,orbit.x)*(light+c*.14*(diffuse-.72))*(1.-c);
      gl_FragColor=vec4(c,1.);
    }`,
  });
  const cladding = casingMaterial(uniforms, vertexShader);
  const graphite = new T.MeshPhongMaterial({
    color: 0x0d1318,
    specular: 0x607688,
    shininess: 58,
    side: T.DoubleSide,
  });
  const steel = new T.MeshPhongMaterial({
    color: 0x263037,
    specular: 0xaac9d4,
    shininess: 47,
  });
  const rubber = new T.MeshPhongMaterial({
    color: 0x06090b,
    specular: 0x283437,
    shininess: 32,
  });
  const cold = new T.DirectionalLight(0xc2e3ff, 2.35);
  cold.position.set(-0.75, 1, 0.6);
  scene.add(cold);
  const rim = new T.DirectionalLight(0x26dcfa, 1.6);
  rim.position.set(1, 0.2, 0.25);
  scene.add(rim);
  const amber = new T.DirectionalLight(0xff9d47, 1.05);
  amber.position.set(-1, -0.6, 0.5);
  scene.add(amber);
  scene.add(new T.AmbientLight(0xc3d5eb, 0.57));
  function add(parent, geo, material, x, y, z) {
    const mesh = new T.Mesh(geo, material);
    mesh.position.copy(point(parent, x, y, z));
    parent.add(mesh);
    return mesh;
  }
  function rotor(parent, x, y, z, r, len) {
    const b = add(
      parent,
      new T.CylinderGeometry(r, r, len, 56),
      graphite,
      x,
      y,
      z,
    );
    b.rotation.x = Math.PI / 2;
    add(
      parent,
      new T.TorusGeometry(r * 0.93, 2.2, 8, 56),
      steel,
      x,
      y,
      z + len / 2,
    );
    add(
      parent,
      new T.TorusGeometry(r * 0.78, 2.7, 8, 56),
      rubber,
      x,
      y,
      z + len / 2,
    );
  }
  function curve(text) {
    const path = new T.Shape();
    const a = text.match(/[MLCQZ]|[-+]?(?:[0-9]*[.])?[0-9]+/gi);
    let i = 0,
      op;
    const num = () => Number(a[i++]),
      vy = () => H - num();
    while (i < a.length) {
      if (/^[A-Za-z]/.test(a[i])) op = a[i++].toUpperCase();
      if (op === "M") {
        path.moveTo(num(), vy());
        op = "L";
      } else if (op === "L") path.lineTo(num(), vy());
      else if (op === "C")
        path.bezierCurveTo(num(), vy(), num(), vy(), num(), vy());
      else if (op === "Q") path.quadraticCurveTo(num(), vy(), num(), vy());
      else if (op === "Z") {
        path.closePath();
        break;
      } else throw Error("Unsupported profile");
    }
    const pts = path
      .getPoints(9)
      .filter((v, i, all) => !i || v.distanceToSquared(all[i - 1]) > 0.03);
    if (pts[0].distanceToSquared(pts[pts.length - 1]) < 0.05) pts.pop();
    return pts;
  }
  // Build a crowned metal casing. Recessed sidewalls and back caps share the
  // edge of the curved, UV-mapped front. Every part is rigid in its joint frame.
  function shell(parent, outline, zFront, thickness, relief) {
    const outline2 = curve(outline);
    const faces = T.ShapeUtils.triangulateShape(outline2, []);
    const count = outline2.length,
      verts = outline2.slice(),
      mid = new Map();
    const indices = [];
    const center = new T.Box2()
      .setFromPoints(outline2)
      .getCenter(new T.Vector2());
    let aa = 0,
      bb = 0,
      ab = 0;
    for (const p of outline2) {
      const x = p.x - center.x,
        y = p.y - center.y;
      aa += x * x;
      bb += y * y;
      ab += x * y;
    }
    const phase = Math.atan2(2 * ab, aa - bb) * 0.5;
    const tangent = new T.Vector2(Math.cos(phase), Math.sin(phase));
    const normal = new T.Vector2(-tangent.y, tangent.x);
    const extent = (v) => {
      const values = outline2.map((p) => p.dot(v));
      const low = Math.min(...values),
        high = Math.max(...values);
      return [(high + low) / 2, Math.max(1, (high - low) * 0.5)];
    };
    const [u0, ul] = extent(tangent),
      [v0, vl] = extent(normal);
    const maxEdge = Math.max(7, Math.min(24, vl * 0.4));
    const threshold = maxEdge * maxEdge;
    function split(i, j, k, level) {
      const ab = verts[i].distanceToSquared(verts[j]),
        bc = verts[j].distanceToSquared(verts[k]),
        ca = verts[k].distanceToSquared(verts[i]);
      if (level >= 15 || Math.max(ab, bc, ca) <= threshold) {
        indices.push(i, j, k);
        return;
      }
      if (bc > ab && bc >= ca) [i, j, k] = [j, k, i];
      else if (ca > ab && ca > bc) [i, j, k] = [k, i, j];
      const key = Math.min(i, j) * 100000 + Math.max(i, j);
      let m = mid.get(key);
      if (m === undefined) {
        m = verts.length;
        verts.push(verts[i].clone().lerp(verts[j], 0.5));
        mid.set(key, m);
      }
      split(i, m, k, level + 1);
      split(m, j, k, level + 1);
    }
    for (const [a, b, c] of faces) split(a, b, c, 0);
    const positions = [],
      normals = [],
      uvs = [];
    const origin = parent.userData.origin || new T.Vector3();
    function profile(p) {
      const u = (p.dot(tangent) - u0) / ul,
        v = (p.dot(normal) - v0) / vl;
      const z = zFront - relief * (0.24 * u * u + 0.76 * v * v);
      const nu = (relief * 0.48 * u) / ul,
        nv = (relief * 1.52 * v) / vl;
      return [
        z,
        tangent.x * nu + normal.x * nv,
        tangent.y * nu + normal.y * nv,
      ];
    }
    // Mirror the crowned lid across the middle of the casing. Its back
    // has its own normals, highlights and unbroken UVs when viewed from behind.
    for (const sign of [1, -1]) {
      for (const p of verts) {
        const [z, nx, ny] = profile(p);
        const height = sign > 0 ? z : 2 * zFront - thickness - z;
        positions.push(p.x - origin.x, p.y - origin.y, height - origin.z);
        normals.push(nx, ny, sign);
        uvs.push(p.x / W, p.y / H);
      }
    }
    const faceCount = indices.length,
      back = verts.length;
    for (let i = 0; i < faceCount; i += 3)
      indices.push(
        indices[i] + back,
        indices[i + 2] + back,
        indices[i + 1] + back,
      );
    const buf = (a, n) => new T.Float32BufferAttribute(a, n);
    const front = new T.BufferGeometry();
    front.setAttribute("position", buf(positions, 3));
    front.setAttribute("normal", buf(normals, 3));
    front.setAttribute("uv", buf(uvs, 2));
    front.setIndex(indices);
    const skin = new T.Mesh(front, face);
    parent.add(skin);
    const wall = [],
      sideUV = [],
      tris = [];
    const perimeter = outline2.reduce(
      (sum, p, i) => sum + p.distanceTo(outline2[(i + 1) % count]),
      0,
    );
    const panelCount = Math.max(2, Math.round(perimeter / (thickness * 1.65)));
    const rings = [0, 0.038, 0.095, 0.905, 0.962, 1];
    const side = T.ShapeUtils.isClockWise(outline2) ? -1 : 1;
    const bevel = [0, 0.041, 0.057, 0.057, 0.041, 0];
    // Adjacent bevel strips must share the exact same lip at every corner.
    const outward = verts.map(() => new T.Vector2());
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      const delta = verts[j].clone().sub(verts[i]).normalize();
      const normal = new T.Vector2(delta.y, -delta.x);
      outward[i].add(normal);
      outward[j].add(normal);
    }
    for (let i = 0; i < count; i++) outward[i].normalize();
    let distance = 0;
    function join(i, j) {
      const sub = mid.get(Math.min(i, j) * 100000 + Math.max(i, j));
      if (sub !== undefined) {
        join(i, sub);
        join(sub, j);
        return;
      }
      const n = wall.length / 3;
      const span = verts[i].distanceTo(verts[j]);
      const direction = verts[j].clone().sub(verts[i]).normalize();
      for (const index of [i, j]) {
        const p = verts[index];
        const vx = index < count ? outward[index].x : direction.y;
        const vy = index < count ? outward[index].y : -direction.x;
        const z = profile(p)[0];
        const depth = thickness - 2 * (zFront - z);
        for (let k = 0; k < rings.length; k++) {
          const lift = bevel[k] * Math.min(55, thickness) * side;
          wall.push(
            p.x - origin.x + lift * vx,
            p.y - origin.y + lift * vy,
            z - origin.z - depth * rings[k],
          );
          sideUV.push(
            ((distance + (index === i ? 0 : span)) * panelCount) / perimeter,
            rings[k],
          );
        }
      }
      for (let k = 0; k < rings.length - 1; k++) {
        const a = n + k,
          b = a + rings.length;
        tris.push(a, b, a + 1, a + 1, b, b + 1);
      }
      distance += span;
    }
    for (let i = 0; i < count; i++) join(i, (i + 1) % count);
    const casing = new T.BufferGeometry();
    casing.setAttribute("position", buf(wall, 3));
    casing.setAttribute("uv", buf(sideUV, 2));
    casing.setIndex(tris);
    casing.computeVertexNormals();
    parent.add(new T.Mesh(casing, cladding));
    return skin;
  }
  const assembly = pivot(scene, 1407, 575, 0);
  const fixed = pivot(assembly, 1420, 490, 0);
  const stand = mountTurntable(scene, uniforms, assembly);
  const shoulder = pivot(assembly, 1420, 490, 0);
  const elbow = pivot(shoulder, 1420, 170, 24);
  const wrist = pivot(elbow, 947, 332, 120);
  rotor(fixed, 1398, 497, -112, 93, 66);
  rotor(shoulder, 1415, 172, -6, 68, 55);
  rotor(elbow, 949, 327, 72, 47, 46);
  // Mechanical details revealed on the return side. Each hose is fixed to
  // one link, and meets a rigid fitting at the pivot of the next link.
  function cable(parent, route, radius, material) {
    const path = new T.CatmullRomCurve3(
      route.map(([x, y, z]) => point(parent, x, y, z)),
    );
    const geometry = new T.TubeGeometry(path, 36, radius, 8, false);
    parent.add(new T.Mesh(geometry, material));
  }
  const lightGuide = new T.MeshBasicMaterial({ color: 0x5efff8 });
  const markerLight = new T.MeshBasicMaterial({ color: 0xffac4a });
  for (const z of [-45, -20]) {
    cable(
      shoulder,
      [
        [1467, 475, z],
        [1532, 374, z],
        [1547, 283, z],
        [1503, 198, z],
        [1446, 160, z],
      ],
      9,
      rubber,
    );
    cable(
      elbow,
      [
        [1401, 152, z],
        [1303, 108, z],
        [1160, 151, z],
        [1075, 150, z],
        [1030, 205, z],
        [980, 273, z],
      ],
      8,
      rubber,
    );
  }
  cable(
    elbow,
    [
      [1114, 212, -47],
      [1178, 186, -49],
      [1248, 160, -47],
    ],
    2.3,
    lightGuide,
  );
  cable(
    shoulder,
    [
      [1400, 308, -75],
      [1382, 350, -80],
      [1364, 386, -75],
    ],
    2,
    markerLight,
  );
  function spindle(parent, x, y, z, r, depth, material, segments = 48) {
    const part = add(
      parent,
      new T.CylinderGeometry(r, r, depth, segments),
      material,
      x,
      y,
      z,
    );
    part.rotation.x = Math.PI / 2;
  }
  // The shaft connects both sides of the fork, including at steep angles.
  spindle(fixed, 1420, 490, -20, 84, 214, graphite);
  spindle(fixed, 1420, 490, -127, 86, 46, steel);
  spindle(fixed, 1420, 490, -153, 80, 9, graphite);
  spindle(fixed, 1420, 490, -156, 62, 11, rubber);
  spindle(fixed, 1420, 490, -162, 51, 7, graphite);
  // Concentric fasteners on the reverse face of each motor housing.
  for (const [part, y, z, radius] of [
    [fixed, 490, -166, 48],
    [shoulder, 170, -82, 35],
  ]) {
    const ring = (ratio, gauge, finish) =>
      add(
        part,
        new T.TorusGeometry(radius * ratio, gauge, 8, 52),
        finish,
        1420,
        y,
        z,
      );
    ring(0.96, 1.25, steel);
    ring(0.6, 1.8, rubber);
    spindle(part, 1420, y, z - 1, radius * 0.52, 5, steel);
    spindle(part, 1420, y, z - 4, radius * 0.35, 3, graphite);
    spindle(part, 1420, y, z - 6, radius * 0.16, 4, rubber, 6);
    for (let i = 0; i < 8; i++) {
      const angle = (i * Math.PI) / 4 + 0.196;
      spindle(
        part,
        1420 + radius * 0.78 * Math.cos(angle),
        y + radius * 0.78 * Math.sin(angle),
        z - 1,
        radius * 0.062,
        4,
        steel,
        6,
      );
    }
  }
  add(fixed, new T.TorusGeometry(58, 1.8, 8, 56), lightGuide, 1420, 490, -162);
  for (let i = 0; i < 8; i++) {
    const theta = (i * Math.PI) / 4;
    spindle(
      fixed,
      1420 + 70 * Math.cos(theta),
      490 + 70 * Math.sin(theta),
      -158,
      4,
      3,
      steel,
      6,
    );
  }
  spindle(shoulder, 1420, 170, -59, 60, 24, graphite);
  spindle(shoulder, 1420, 170, -72, 49, 9, rubber);
  spindle(shoulder, 1420, 170, -78, 39, 7, steel);
  add(
    shoulder,
    new T.TorusGeometry(46, 1.6, 8, 48),
    markerLight,
    1420,
    170,
    -77,
  );
  // Rear bearing, base, and stationary front cover.
  shell(
    fixed,
    "M1261 493 Q1272 484 1284 487 L1318 463 L1405 442 L1445 566 L1293 583 L1263 570 L1266 532 Q1255 514 1261 493 Z",
    -60,
    65,
    14,
  );
  shell(
    fixed,
    "M1307 575 L1342 528 Q1354 413 1456 410 Q1515 408 1542 454 L1550 452 L1555 462 L1556 518 L1560 526 L1559 577 Q1428 571 1307 575 Z",
    119,
    100,
    25,
  );
  // Upper link, hardline harness and cheek of the main rotary actuator.
  shell(
    shoulder,
    "M1273 490 L1282 472 L1283 457 L1310 382 L1336 336 L1355 314 L1383 270 L1351 195 Q1336 154 1360 125 Q1384 99 1422 100 Q1475 101 1492 158 Q1506 194 1480 223 L1506 249 L1511 293 L1480 374 L1457 408 Q1368 408 1346 465 L1331 536 L1306 573 L1287 553 Q1268 521 1273 490 Z",
    38,
    103,
    20,
  );
  shell(
    shoulder,
    "M1432 414 C1529 401 1542 353 1517 262 L1480 197 L1480 145 C1515 178 1532 218 1549 260 C1572 325 1555 375 1525 402 L1514 429 Q1474 406 1432 414 Z",
    2,
    20,
    6,
  );
  shell(
    shoulder,
    "M1365 128 C1385 94 1443 90 1470 121 Q1500 157 1490 200 L1476 219 L1472 246 L1413 267 L1382 233 C1358 205 1347 152 1365 128 Z",
    95,
    66,
    25,
  );
  // Forearm coupler seats under the elbow cap so neither direction opens a seam.
  shell(
    elbow,
    "M910 309 L910 283 L916 269 L924 263 L928 255 L960 235 L978 227 L1007 221 L1049 216 L1066 210 L1105 199 L1107 192 L1167 172 L1224 149 L1296 119 L1350 111 L1396 103 Q1342 130 1354 179 Q1356 219 1387 247 L1356 313 L1339 302 L1331 286 L1297 283 Q1267 318 1214 289 L1146 318 L1130 322 L1104 339 L1075 348 L1068 351 L1011 380 Q983 388 962 374 L944 354 L907 323 Z",
    68,
    109,
    19,
  );
  shell(
    elbow,
    "M999 220 C1006 185 1037 162 1047 155 C1070 129 1131 154 1168 133 L1171 127 L1202 120 C1243 107 1273 79 1338 100 L1366 107 L1327 113 C1275 100 1248 134 1213 139 L1180 156 L1162 163 Q1134 172 1092 167 Q1050 160 1045 215 L1022 217 L1023 186 Q1013 195 1008 218 Z",
    32,
    22,
    7,
  );
  // Additional barrel and a floating ring at the palm-axis swivel.
  shell(
    elbow,
    "M912 305 Q913 254 971 251 L987 252 L1010 277 Q1035 333 1001 370 Q976 390 942 365 L911 327 Z",
    107,
    91,
    14,
  );
  // Fit the wrist axis to the angled bearing. The four knuckles
  // run along the transverse axis and are not coplanar on screen.
  const { root: hand, pose: poseHand } = createHand();
  const transverse = new T.Vector3(0.845, -0.19, 0.5).normalize();
  const axis = new T.Vector3(0.55, 0.5, -0.665).normalize();
  const back = new T.Vector3().crossVectors(transverse, axis).normalize();
  transverse.crossVectors(axis, back);
  hand.quaternion.setFromRotationMatrix(
    new T.Matrix4().makeBasis(transverse, axis, back),
  );
  const mount = hand.quaternion.clone();
  hand.position.copy(point(wrist, 910, 344, 111));
  hand.name = "hero-palm";
  wrist.add(hand);
  const anchor = point(wrist, 972, 363, 135);
  const marker = new T.Vector3();
  function pose(x, y, curl, yaw = 0, pitch = 0, joints) {
    // Orbit about the centre of the whole arm, not the servo. This keeps
    // the fingertips in-frame and leaves room for the introduction on the left.
    const angle = yaw % (2 * Math.PI),
      side = Math.sin(angle),
      front = Math.cos(angle);
    const turn = T.MathUtils.smoothstep(1 - front, 0, 0.36);
    const frontWindow = T.MathUtils.smoothstep(front, 0.34, 1);
    const scale =
      1 -
      (0.145 - 0.08 * side * side) * turn -
      0.18 * Math.max(-side, 0) * frontWindow -
      0.024 * Math.min(1, 1.8 * Math.abs(x) + Math.abs(y)) * frontWindow;
    orbit.set(turn, 1407, scale);
    assembly.scale.setScalar(scale);
    assembly.position.x =
      1168 + (1407 - 1168) * front * scale - side * (74 - 58 * side) * scale;
    assembly.position.y = H - 575;
    assembly.rotation.set(pitch * 0.62 + 0.022 * side * side, angle, 0, "XYZ");
    stand(angle, scale);
    // Lift the gripper as it swings across the viewer. Roll the wrist a
    // little on steep views so the fingers do not all project into one line.
    x *= 1 - 0.58 * turn;
    y = y * (1 - 0.6 * turn) - 0.34 * side * side - 0.11 * Math.max(y, 0) ** 2;
    const a = solveIK(x, y);
    // The elbow counterbalances the shoulder so the fingertips clear
    // the bench. The wrist rotates about the actual coupling axis.
    if (joints) {
      a.shoulder += joints.shoulder ?? 0;
      a.elbow += (joints.elbow ?? 0) - 0.76 * (joints.shoulder ?? 0);
      a.wrist -= (joints.elbow ?? 0) + 0.24 * (joints.shoulder ?? 0);
    }
    hand.quaternion.copy(mount);
    hand.rotateY((joints?.wrist ?? 0) + 0.085 * x + 0.045 * y);
    shoulder.rotation.set(0.008 * y, -0.018 * x, a.shoulder, "ZYX");
    elbow.rotation.set(0.029 * y, 0.024 * x, a.elbow, "ZYX");
    wrist.rotation.set(
      0.075 * y,
      -0.095 * x - 0.4 * side ** 5,
      a.wrist + 0.076 * Math.max(y, 0) * frontWindow,
      "ZYX",
    );
    poseHand(curl, x, joints);
    cursor.set(
      x,
      y,
      Math.min(1, 1.35 * Math.hypot(x, y) + Math.abs(curl) * 0.42),
    );
    cold.position.x = -0.75 + 0.65 * x;
    marker.copy(anchor);
    wrist.localToWorld(marker);
    return {
      hub: assembly.position.x,
      x: marker.x,
      y: H - marker.y,
    };
  }
  function dispose() {
    // Shared casing and shader materials, but distinct per-part geometry.
    const materials = new Set();
    scene.traverse((obj) => {
      if (!obj.isMesh) return;
      obj.geometry.dispose();
      materials.add(obj.material);
    });
    for (const material of materials) material.dispose();
    albedo.dispose();
    room.dispose();
    scene.clear();
  }
  pose(0, 0, 0);
  return {
    scene,
    camera,
    pose,
    dispose,
  };
}
