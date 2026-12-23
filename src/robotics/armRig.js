import * as T from "three";
import { assembleArm } from "./xarm.js";
import { homeAngles } from "./homeMotion.js";
import { createArmMotion } from "./armMotion.js";
import { fingerDrive } from "./wristHand.js";
import { mountTurntable } from "./turntable.js";

const W = 1672,
  H = 941;
const rad = Math.PI / 180;

function laboratory(image, cursor) {
  const room = new T.Texture(image);
  room.needsUpdate = true;
  const uniforms = {
    hub: { value: 1384 },
    backgroundMap: { value: room },
    inputPose: { value: cursor },
  };
  const vertexShader = `
    varying vec2 uv0;
    void main(){
      uv0=uv;
      gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`;
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(W, H),
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: `
    uniform sampler2D backgroundMap;
    uniform vec3 inputPose;
    uniform float hub;
    varying vec2 uv0;
    void main(){
      vec2 p=vec2(uv0.x,1.-uv0.y)*vec2(1672.,941.);
      // The equipment on the back wall shifts less than the spindle.
      float farWall = 1. - smoothstep(450.,619.,p.y);
      vec2 offset=vec2((1407.-hub)*.000036+inputPose.x*.003,inputPose.y*.002);
      vec2 offsetUV=uv0+offset*farWall*4.*uv0*(1.-uv0);
      vec3 lab=texture2D(backgroundMap,offsetUV).rgb;
      // Replace the photographed pedestal with the revolving spindle. Reveal
      // an extension of the bare wall where it used to stand.
      float mask=smoothstep(1090.,1150.,p.x)*smoothstep(615.,647.,p.y);
      vec2 bare=vec2(uv0.x,1.-(618.+(p.y-618.)*.22)/941.);
      float fade=1.-smoothstep(703.,727.,p.y);
      vec3 color=mix(lab,texture2D(backgroundMap,bare).rgb,mask*fade);
      vec2 foot=(p-vec2(hub,713.))/vec2(184.,17.);
      float pool=exp(-foot.y*foot.y)*exp(-pow(abs(foot.x),6.));
      color*=1.-.68*pool;
      color+=vec3(.013,.16,.165)*exp(-abs(foot.y-.91))*exp(-foot.x*foot.x*1.7);
      vec2 light=(p-vec2(837.+128.*inputPose.x,727.+19.*inputPose.y))/vec2(131.,26.);
      color+=vec3(.012,.044,.051)*exp(-dot(light,light))*inputPose.z*max(.0,.52+.5*inputPose.y);
      gl_FragColor=vec4(color,1.);
    }`,
    }),
  );

  backdrop.position.set(W / 2, H / 2, -1100);
  return backdrop;
}

function lightLab(scene) {
  function lamp(color, intensity, x, y, z) {
    const light = new T.DirectionalLight(color, intensity);
    light.target.position.set(1150, 530, 0);
    light.position.set(x, y, z).add(light.target.position);
    scene.add(light, light.target);
    return light;
  }
  const key = lamp(0xffeedc, 1.82, -880, 1310, 790);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -660,
    right: 660,
    top: 660,
    bottom: -660,
    near: 720,
    far: 2800,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.75;
  key.shadow.bias = -0.00014;
  lamp(0x23dbff, 4.1, 3, 0.1, -2);
  lamp(0x88cfff, 2, -2, 3, -3);
  lamp(0xff8938, 0.77, -1, -1.5, 0.25);
  return key.shadow;
}

// Wide manual reaches can pass the edges of the hero. Fit the complete
// assembly into the right side of the shot, keeping its foot on the bench.
function createFraming(assembly) {
  const pieces = [];
  assembly.traverse((mesh) => {
    if (!mesh.isMesh) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    pieces.push(mesh);
  });
  const bounds = new T.Box3(),
    box = new T.Box3();
  let lastYaw, lastPitch;
  return function frame(yaw, pitch, lock) {
    if (lock && lastYaw === yaw && lastPitch === pitch)
      return assembly.position.x;
    lastYaw = yaw;
    lastPitch = pitch;
    assembly.rotation.set(0.075 + 0.32 * pitch, yaw, 0, "XYZ");
    assembly.position.set(0, 0, 0);
    assembly.scale.setScalar(1);
    assembly.updateMatrixWorld();
    bounds.makeEmpty();
    let top = 0;
    for (const part of pieces) {
      box.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld);
      bounds.union(box);
      // Refine the upper silhouette of long, tilted links. The corners of
      // their boxes would make the shot zoom in and out even during tracking.
      if (box.max.y > Math.max(top, 542)) {
        const e = part.matrixWorld.elements;
        const v = part.geometry.attributes.position.array;
        for (let i = 0; i < v.length; i += 3)
          top = Math.max(
            top,
            e[1] * v[i] + e[5] * v[i + 1] + e[9] * v[i + 2] + e[13],
          );
      }
    }
    const { min, max } = bounds;
    const left = 675,
      right = 1642;
    const scale = Math.min(
      1,
      (right - left) / (max.x - min.x),
      (714 - 102) / (top + 70),
    );
    const center = 1135 + 249 * Math.cos(yaw) - 84 * Math.sin(yaw);
    const hub = T.MathUtils.clamp(
      center,
      left - min.x * scale,
      right - max.x * scale,
    );
    assembly.scale.setScalar(scale);
    assembly.position.set(hub, 227 + 70 * scale, 0);
    return hub;
  };
}

// Highlight the selected housing alone. The materials are shared between
// links, so tint a reusable copy rather than changing every white shell.
function jointLighting(root) {
  const links = homeAngles.map((_, i) =>
    root
      .getObjectByName("link" + (i + 1))
      .children.filter((child) => child.isMesh),
  );
  const tinted = new Map();
  const originals = new Map();
  return {
    show(index) {
      for (const [part, material] of originals) part.material = material;
      originals.clear();
      for (const part of links[index] ?? []) {
        const material = part.material;
        originals.set(part, material);
        if (!tinted.has(material)) {
          const copy = material.clone();
          copy.color.multiply(new T.Color(0x58eaff));
          copy.emissive.setHex(0x006579);
          tinted.set(material, copy);
        }
        part.material = tinted.get(material);
      }
    },
    dispose() {
      this.show(null);
      tinted.forEach((material) => material.dispose());
    },
  };
}

export function createLabRobot(image, armData, handData) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(0, W, H, 0, 0.5, 3200);
  camera.position.z = 1500;
  const cursor = new T.Vector3();
  const backdrop = laboratory(image, cursor);
  const shadow = lightLab(scene);
  const robot = assembleArm(armData, handData);
  const motion = createArmMotion(armData);
  const poseHand = fingerDrive(robot.hand);
  const assembly = new T.Group();
  // Convert metres to the lab's image coordinates once for the entire chain.
  robot.frame.scale.setScalar(818);
  assembly.add(robot.frame);
  mountTurntable(assembly);
  scene.add(assembly, backdrop);

  const highlights = jointLighting(robot.frame);
  const wrist = new T.Vector3();
  const angles = new Float64Array(7);
  const frame = createFraming(assembly);
  function pose(x = 0, y = 0, curl = -1, yaw = 0, pitch = 0, joints) {
    const degrees = joints?.angles ?? motion.follow(x, y);
    for (let i = 0; i < 7; i++) angles[i] = degrees[i] * rad;
    robot.setJoints(angles);
    // Frame the reach with an open hand so flexing a finger cannot pan the lab.
    poseHand(-1);
    const hub = frame(yaw, pitch, joints?.lockView);
    poseHand(curl, x, joints);
    backdrop.material.uniforms.hub.value = hub;
    cursor.set(x, y, Math.max(0, curl));
    robot.flange.parent.getWorldPosition(wrist);
    return { x: wrist.x, y: H - wrist.y, hub };
  }
  function dispose() {
    highlights.dispose();
    const geometries = new Set(),
      materials = new Set();
    scene.traverse((obj) => {
      if (!obj.isMesh) return;
      geometries.add(obj.geometry);
      materials.add(obj.material);
    });
    geometries.forEach((geometry) => geometry.dispose());
    materials.forEach((material) => material.dispose());
    backdrop.material.uniforms.backgroundMap.value.dispose();
    shadow.dispose();
  }
  pose();
  return {
    scene,
    camera,
    pose,
    dispose,
    motion,
    robot,
    highlight: highlights.show,
  };
}
