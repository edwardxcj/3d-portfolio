import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
} from "three";

// Albedo, specular response, satin finish and light-guide emission.
// One shader for the whole hand keeps the many small parts in a single
// draw per rigid link. Lighting follows the camera in both lab views.
export const rubber = [0.046, 0.075, 0.95, 0];
export const carbon = [0.044, 0.27, 0.27, 0];
export const gunmetal = [0.113, 0.49, 0.37, 0];
export const titanium = [0.246, 0.51, 0.49, 0];
export const chrome = [0.16, 0.96, 0.08, 0];
export const ceramic = [0.205, 0.43, 0.5, 0];
export const light = [0.074, 0.21, 0.3, 0.72];

export function handFinish() {
  return new ShaderMaterial({
    vertexShader: `
      attribute vec4 finish;
      varying vec4 surface;
      varying vec3 point, N, eye;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        eye = isOrthographic ? vec3(0.,0.,1.) : -p.xyz;
        point = position;
        N = normalMatrix * normal;
        surface = finish;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec4 surface;
      varying vec3 point, N, eye;
      float strip(float u, float w) {return exp(-u*u/(w*w));}
      float grain(vec2 p){
        vec3 q = fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        q += dot(q, q.yzx+33.33);
        return fract((q.x+q.y)*q.z)-.5;
      }
      void main() {
        vec3 n=normalize(N), v=normalize(eye), r=reflect(-v,n);
        float satin=surface.z;
        float rim=pow(1.-clamp(dot(n,v),0.,1.),4.);
        float wrap=clamp(.58+.45*n.y-.24*n.x+.16*n.z, .18, 1.2);
        vec3 c=surface.x*vec3(.93,.99,1.)*wrap;
        // Softbox, light from the ceiling, warm tool bench and cyan rim.
        float key=strip(r.x+.32*r.z+.36*r.y,.105+.24*satin);
        float overhead=strip(r.y-.79+.14*r.x,.052+.19*satin);
        float ceiling=strip(r.y-.42+.18*r.z,.025+.085*satin);
        vec3 env=vec3(.83,.9,1.)*(.70*key*max(0.,r.y+.34)
              +.95*overhead+.38*ceiling+.45*rim);
        env+=vec3(1.,.6,.30)*(.48*strip(r.x+.84-.08*r.y,.112+.16*satin)
              +.57*strip(r.y+.68,.06+.12*satin)*max(0.,-r.x));
        env+=vec3(.02,.88,1.)*(.85*strip(r.x-.88,.046+.125*satin)
              +.62*strip(r.y+.86-.14*r.x,.03+.095*satin));
        // The bevels keep a crisp white edge even on the dark couplers.
        env+=vec3(.72,.87,1.)*(.54*strip(r.x+.55,.024+.035*satin)
              +.62*strip(r.y-.93,.03+.04*satin))*smoothstep(-.3,.8,r.z);
        env+=vec3(.59,.76,.86)*(.16*strip(r.x-.29,.085+satin*.10)
              +.28*strip(r.y+.28,.10));
        c+=env*(surface.y+.13*rim)*(1.-.32*satin);
        float brush=grain(vec2(floor((point.x+.34*point.z)*3.),floor(point.y*.18)));
        c*=1.+.18*satin*brush;
        c+=vec3(.043,.88,.96)*surface.w;
        gl_FragColor=vec4(c,1.);
      }`,
  });
}

// A cross section is [distance along -Y, half width, half depth, center X,
// center Z, light level]. Superellipses give the milled shells flat faces
// with continuous rolled edges. Circular profiles are used for bearings.
export function machine(parent, material) {
  const vertices = [],
    indices = [],
    finishes = [];
  function loft(rows, finish, power = 0.53, sides = 24, axis = "y") {
    const start = vertices.length / 3;
    function vertex(u, t, v, level) {
      if (axis === "x") vertices.push(t, u, v);
      else if (axis === "z") vertices.push(u, v, t);
      else vertices.push(u, -t, v);
      finishes.push(
        finish[0] * level,
        finish[1] * level,
        finish[2],
        finish[3] * level,
      );
    }
    const shape = (v) =>
      Math.sign(v) * Math.pow(Math.abs(v) < 1e-6 ? 0 : Math.abs(v), power);
    for (const [j, [t, w, d, x = 0, z = 0, level = 1]] of rows.entries()) {
      for (let i = 0; i < sides; i++) {
        const angle = (i * Math.PI * 2) / sides;
        vertex(
          x + w * shape(Math.cos(angle)),
          t,
          z + d * shape(Math.sin(angle)),
          level,
        );
        if (!j) continue;
        const a = start + (j - 1) * sides + i,
          b = start + (j - 1) * sides + ((i + 1) % sides);
        indices.push(a, b, a + sides, b, b + sides, a + sides);
      }
    }
    for (const j of [0, rows.length - 1]) {
      const [t, , , x = 0, z = 0, level = 1] = rows[j],
        cap = vertices.length / 3;
      vertex(x, t, z, level);
      const rim = start + j * sides;
      for (let i = 0; i < sides; i++) {
        const a = rim + i,
          b = rim + ((i + 1) % sides);
        indices.push(cap, j ? a : b, j ? b : a);
      }
    }
  }
  function plate(t0, t1, w, d, x, z, finish, b = 1.2, taper = 1) {
    const f = Math.min(b, d * 0.68, w * 0.65, (t1 - t0) * 0.32);
    loft(
      [
        [t0, w - f, d - f, x, z, 0.54],
        [t0 + 0.28 * f, w - 0.27 * f, d - 0.27 * f, x, z],
        [t0 + f, w, d, x, z],
        [t1 - f, w * taper, d, x, z],
        [t1 - 0.28 * f, w * taper - 0.27 * f, d - 0.27 * f, x, z],
        [t1, w * taper - f, d - f, x, z, 0.68],
      ],
      finish,
      0.45,
      16,
    );
  }
  function barrel(axis, x, z, start, end, r, finish, b = 1, sides = 24) {
    const f = Math.min(b, r * 0.38, (end - start) * 0.36);
    loft(
      [
        [start, r - f, r - f, x, z, 0.55],
        [start + f, r, r, x, z],
        [end - f, r, r, x, z],
        [end, r - f, r - f, x, z, 0.64],
      ],
      finish,
      1,
      sides,
      axis,
    );
  }
  function screw(x, t, z, r = 1.75) {
    barrel("z", x, -t, z - 0.85, z + 0.16, r, carbon, 0.24, 12);
    barrel("z", x, -t, z + 0.12, z + 0.34, r * 0.76, gunmetal, 0.12, 10);
    barrel("z", x, -t, z + 0.29, z + 0.39, r * 0.43, rubber, 0.04, 6);
  }
  function assemble() {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("finish", new Float32BufferAttribute(finishes, 4));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
  }
  return { loft, plate, barrel, screw, assemble };
}
