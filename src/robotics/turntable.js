import * as T from "three";

// The base of the arm is the local origin. The bottom ring rests on the bench.
export function mountTurntable(assembly) {
  const steel = new T.MeshStandardMaterial({
    color: 0x485861,
    roughness: 0.28,
    metalness: 0.87,
  });
  const graphite = new T.MeshStandardMaterial({
    color: 0x131e24,
    roughness: 0.37,
    metalness: 0.64,
  });
  const signal = new T.MeshBasicMaterial({
    color: 0x76ffff,
    toneMapped: false,
  });
  function ring(top, bottom, high, low, material) {
    const mesh = new T.Mesh(
      new T.CylinderGeometry(top, bottom, high - low, 96),
      material,
    );
    mesh.position.y = (low + high) / 2;
    mesh.castShadow = mesh.receiveShadow = material !== signal;
    assembly.add(mesh);
  }
  ring(91, 95, 0, -5, steel);
  ring(94, 94, -5, -17, graphite);
  ring(116, 118, -17, -22, steel);
  ring(141, 141, -22, -31, graphite);
  ring(174, 180, -31, -36, steel);
  ring(180, 180, -36, -42, graphite);
  ring(179, 179, -42, -46, signal);
  ring(180, 180, -46, -61, graphite);
  ring(180, 184, -61, -64, steel);
  ring(184, 184, -64, -70, graphite);
  const cap = new T.CylinderGeometry(5, 5, 4, 6);
  for (let i = 0; i < 8; i++) {
    const bolt = new T.Mesh(cap, graphite);
    const a = (i * Math.PI) / 4;
    bolt.position.set(78 * Math.cos(a), 2, 78 * Math.sin(a));
    bolt.castShadow = true;
    assembly.add(bolt);
  }
}
