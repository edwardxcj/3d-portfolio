import * as T from "three";
import { buildHeroHand } from "./hand.js";
import { solveIK } from "./solveIK.js";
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
  const uniforms = {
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
    uniform sampler2D photo,backgroundMap;
    uniform vec3 inputPose;
    varying vec2 uv0;
    void main(){
      vec2 p=vec2(uv0.x,1.-uv0.y)*vec2(1672.,941.);
      vec3 base=texture2D(photo,uv0).rgb;
      vec3 lab=texture2D(backgroundMap,uv0).rgb;
      float bottom=mix(614.,592.,smoothstep(1000.,1160.,p.x));
      float m=smoothstep(575.,685.,p.x)*(1.-smoothstep(1567.,1617.,p.x))
             *smoothstep(47.,84.,p.y)*(1.-smoothstep(bottom,bottom+35.,p.y));
      vec3 color=mix(base,lab,m);
      vec2 light=(p-vec2(837.+128.*inputPose.x,727.+19.*inputPose.y))/vec2(131.,26.);
      color+=vec3(.012,.044,.051)*exp(-dot(light,light))*inputPose.z*max(.0,.52+.5*inputPose.y);
      gl_FragColor=vec4(color,1.);
    }`,
    }),
  );
  backdrop.position.set(W / 2, H / 2, -620);
  scene.add(backdrop);
  const face = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    side: T.DoubleSide,
    fragmentShader: `
    uniform sampler2D photo;
    uniform vec3 inputPose;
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
      c+=inputPose.z*(light+c*.14*(diffuse-.72))*(1.-c);
      gl_FragColor=vec4(c,1.);
    }`,
  });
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
  function joint(parent, x, y, z, r) {
    return add(parent, new T.SphereGeometry(r, 24, 16), rubber, x, y, z - 6);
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
    for (const p of verts) {
      const [z, nx, ny] = profile(p);
      positions.push(p.x - origin.x, p.y - origin.y, z - origin.z);
      normals.push(nx, ny, 1);
      uvs.push(p.x / W, p.y / H);
    }
    const buf = (a, n) => new T.Float32BufferAttribute(a, n);
    const front = new T.BufferGeometry();
    front.setAttribute("position", buf(positions, 3));
    front.setAttribute("normal", buf(normals, 3));
    front.setAttribute("uv", buf(uvs, 2));
    front.setIndex(indices);
    const skin = new T.Mesh(front, face);
    parent.add(skin);
    const wall = [],
      tris = [];
    function join(i, j) {
      const sub = mid.get(Math.min(i, j) * 100000 + Math.max(i, j));
      if (sub !== undefined) {
        join(i, sub);
        join(sub, j);
        return;
      }
      const n = wall.length / 3;
      for (const index of [i, j]) {
        const p = verts[index],
          x = p.x - origin.x,
          y = p.y - origin.y,
          z = profile(p)[0] - origin.z;
        wall.push(
          x,
          y,
          z,
          x + (center.x - p.x) * 0.045,
          y + (center.y - p.y) * 0.045,
          z - thickness,
        );
      }
      tris.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
    }
    for (let i = 0; i < count; i++) join(i, (i + 1) % count);
    const off = wall.length / 3;
    for (const p of outline2)
      wall.push(
        p.x - origin.x + (center.x - p.x) * 0.045,
        p.y - origin.y + (center.y - p.y) * 0.045,
        profile(p)[0] - origin.z - thickness,
      );
    for (const [a, b, c] of faces) tris.push(off + a, off + c, off + b);
    const casing = new T.BufferGeometry();
    casing.setAttribute("position", buf(wall, 3));
    casing.setIndex(tris);
    casing.computeVertexNormals();
    parent.add(new T.Mesh(casing, graphite));
    return skin;
  }
  const fixed = pivot(scene, 1420, 490, 0);
  const shoulder = pivot(scene, 1420, 490, 0);
  const elbow = pivot(shoulder, 1420, 170, 24);
  const wrist = pivot(elbow, 947, 332, 120);
  rotor(fixed, 1398, 497, -112, 93, 66);
  rotor(shoulder, 1415, 172, -6, 68, 55);
  rotor(elbow, 949, 327, 72, 47, 46);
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
    "M1218 550 L1232 547 L1264 547 L1262 578 L1297 575 L1328 574 L1451 570 L1565 577 L1565 606 L1572 610 L1573 621 L1622 622 L1625 644 L1664 649 L1669 673 L1123 681 L1137 656 L1150 652 L1150 644 L1189 641 L1190 632 L1215 631 L1214 617 Q1194 600 1217 581 Z",
    129,
    145,
    9,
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
  shell(
    wrist,
    "M890 316 L908 315 L922 300 Q948 291 966 312 Q988 337 961 376 L925 368 L885 350 Z",
    132,
    58,
    10,
  );
  const poseHand = buildHeroHand(wrist, shell, pivot, joint);
  const anchor = point(wrist, 972, 363, 135);
  const marker = new T.Vector3();
  function pose(x, y, curl) {
    const a = solveIK(x, y);
    shoulder.rotation.set(0.008 * y, -0.018 * x, a.shoulder, "ZYX");
    elbow.rotation.set(0.029 * y, 0.024 * x, a.elbow, "ZYX");
    wrist.rotation.set(0.075 * y, -0.095 * x, a.wrist, "ZYX");
    poseHand(curl, x);
    cursor.set(
      x,
      y,
      Math.min(1, 1.35 * Math.hypot(x, y) + Math.abs(curl) * 0.42),
    );
    cold.position.x = -0.75 + 0.65 * x;
    marker.copy(anchor);
    wrist.localToWorld(marker);
    return {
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
  return {
    scene,
    camera,
    pose,
    dispose,
  };
}
