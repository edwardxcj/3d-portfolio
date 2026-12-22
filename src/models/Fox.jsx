/* eslint-disable react/no-unknown-property */
import { useEffect, useMemo, useRef } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, ShaderMaterial } from "three";

import scene from "../assets/3d/fox.glb";

// Original model: https://sketchfab.com/3d-models/fox-f372c04de44640fbb6a4f9e4e5845c78
const parts = ["Object_7", "Object_8", "Object_9", "Object_10", "Object_11"];

// Give every triangle its own corner coordinates. The fine luminous edges
// then follow the skinning in the same draw call as the translucent facets.
function projectedGeometry(source) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  const count = geometry.attributes.position.count;
  const corners = new Uint8Array(count * 3);
  for (let i = 0; i < count; i++) corners[i * 3 + (i % 3)] = 1;
  geometry.setAttribute("corner", new BufferAttribute(corners, 3));
  return geometry;
}

function projectedMaterial() {
  return new ShaderMaterial({
    transparent: true,
    toneMapped: false,
    uniforms: { time: { value: 0 }, pixelRatio: { value: 1 } },
    vertexShader: /* glsl */ `
      #include <skinning_pars_vertex>
      attribute vec3 corner;
      varying vec3 vCorner, vPosition;
      varying vec2 vPalette;
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        #include <project_vertex>
        vCorner = corner;
        vPosition = mvPosition.xyz;
        vPalette = vec2(uv.x, position.y);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float time, pixelRatio;
      varying vec3 vCorner, vPosition;
      varying vec2 vPalette;
      void main() {
        vec3 normal = normalize(cross(dFdx(vPosition), dFdy(vPosition)));
        float rim = pow(1.0 - abs(dot(normal, normalize(vPosition))), 2.0);
        float light = 0.5 + 0.5 * dot(normal, normalize(vec3(-0.6, 0.9, 0.25)));

        // Preserve the GLB palette's distinct muzzle, ears, chest and tail.
        float white = step(0.75, vPalette.x);
        float nose = step(0.25, vPalette.x) - step(0.5, vPalette.x);
        float dark = max(nose, 1.0 - smoothstep(-3.15, -2.65, vPalette.y));
        vec3 tint = mix(vec3(0.002, 0.045, 0.095), vec3(0.008, 0.56, 0.67), light * light);
        tint = mix(tint, vec3(0.35, 0.86, 0.94) * (0.44 + 0.56 * light), white);
        tint += vec3(0.06, 0.57, 0.63) * rim;

        vec3 distancePx = vCorner / max(fwidth(vCorner) * pixelRatio, vec3(0.0001));
        float nearest = min(min(distancePx.x, distancePx.y), distancePx.z);
        float edge = 1.0 - smoothstep(0.0, 0.70, nearest);
        float sweep = smoothstep(0.91, 1.0, cos(0.80 * vPosition.y - 1.15 * time));
        float scan = sin(1.95 * gl_FragCoord.y / pixelRatio);
        tint *= 0.91 + 0.09 * scan + 0.32 * sweep;
        tint = mix(tint, vec3(0.28, 1.0, 1.0), edge * (0.40 + 0.32 * rim));
        tint = mix(tint, vec3(0.001, 0.015, 0.028) + 0.10 * tint, dark);
        gl_FragColor = vec4(tint, min(1.0, 0.76 + 0.19 * rim + 0.2 * edge + 0.2 * dark));
        #include <colorspace_fragment>
      }
    `,
  });
}

export default function Fox({ currentAnimation, ...props }) {
  const group = useRef();
  const { nodes, animations } = useGLTF(scene);
  const { actions } = useAnimations(animations, group);
  const material = useMemo(projectedMaterial, []);
  const meshes = useMemo(
    () =>
      parts.map((name) => ({
        name,
        geometry: projectedGeometry(nodes[name].geometry),
        skeleton: nodes[name].skeleton,
      })),
    [nodes],
  );

  useEffect(() => {
    const action = actions[currentAnimation];
    action?.reset().play();
    return () => {
      action?.stop();
    };
  }, [actions, currentAnimation]);

  useEffect(
    () => () => {
      material.dispose();
      meshes.forEach(({ geometry }) => geometry.dispose());
    },
    [material, meshes],
  );

  useFrame(({ clock, gl }) => {
    material.uniforms.time.value = clock.elapsedTime;
    material.uniforms.pixelRatio.value = gl.getPixelRatio();
  });

  return (
    <group ref={group} {...props} dispose={null}>
      <primitive object={nodes.GLTF_created_0_rootJoint} />
      {meshes.map((part) => (
        <skinnedMesh key={part.name} {...part} material={material} />
      ))}
    </group>
  );
}

useGLTF.preload(scene);

Fox.propTypes = {
  currentAnimation({ currentAnimation }) {
    if (!["idle", "walk", "hit"].includes(currentAnimation)) {
      return new Error("Expected the fox animation to be idle, walk or hit.");
    }
    return null;
  },
};
