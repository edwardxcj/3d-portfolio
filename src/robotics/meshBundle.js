import * as T from "three";
import { gunzipSync } from "three/examples/jsm/libs/fflate.module.js";

export async function loadBundle(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error("Robot model unavailable");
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

export function unpackMesh({ positions, indices }) {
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
}
