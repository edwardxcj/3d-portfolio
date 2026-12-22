import * as T from "three";

// Narrow bands of polished metal catch the ceiling strips as a housing turns.
// uv.x measures distance along its perimeter in panel lengths; uv.y runs from
// the front lip to the back lip. Nothing depends on the screen-space silhouette.
export function casingMaterial(uniforms, vertexShader) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader,
    side: T.DoubleSide,
    fragmentShader: `
    uniform sampler2D backgroundMap;
    varying vec2 uv0;
    varying vec3 world;
    varying vec3 n;
    float band(float x,float r){return exp(-x*x/(r*r));}
    void main(){
      vec3 normalW = normalize(n);
      if(normalW.z<0.) normalW=-normalW;
      vec3 eye=normalize(vec3(1180.-world.x,775.-world.y,2070.-world.z));
      vec3 ray=reflect(-eye,normalW);
      vec3 env=texture2D(backgroundMap,vec2(.5)+.47*ray.xy).rgb;
      float depth=min(uv0.y,1.-uv0.y);
      vec2 q=vec2(abs(fract(uv0.x)-.5),depth);
      float top=band(ray.y-.7,.19);
      float key=band(ray.x+ray.y*.45+.33,.22);
      float rim=pow(1.-max(0.,normalW.z),3.);
      vec3 c=vec3(.038,.051,.063)+env*.38;
      c+=vec3(.24,.25,.28)*(top+key*.6+.6*rim);
      c+=vec3(.12,.37,.40)*band(ray.x-.82,.12);
      c+=vec3(.28,.15,.053)*band(ray.x+.86,.14);
      c*=1.-.68*band(depth-.17,.016)-.31*band(q.x-.5,.012);
      c+=vec3(.19,.22,.24)*band(depth-.143,.009);
      float d=length((q-vec2(.424,.31))*vec2(1.65,1.));
      c*=.26+.74*smoothstep(.037,.052,d);
      c+=vec3(.26,.29,.30)*band(d-.049,.012);
      float led=length(vec2(max(q.x-.165,0.)*1.65,depth-.46));
      c*=.44+.56*smoothstep(.056,.07,led);
      c+=vec3(.05,.89,.97)*(.25*band(led,.094)+band(led,.021));
      gl_FragColor=vec4(c,1.);
    }`,
  });
}

// The turntable is rotationally symmetric. Each step has a real horizontal
// ledge and vertical riser. The photographed brushed steel reflections are
// indexed by view-facing azimuth, while the machined slots rotate with the arm.
export function mountTurntable(scene, uniforms, assembly) {
  const profile = [
    [0, 706],
    [238, 706],
    [243, 700],
    [243, 682],
    [245, 681],
    [245, 648],
    [238, 645],
    [179, 645],
    [179, 612],
    [173, 608],
    [146, 608],
    [146, 601],
    [156, 601],
    [156, 580],
    [153, 575],
    [115, 575],
    [112, 565],
    [0, 565],
  ];
  const geometry = new T.LatheGeometry(
    profile.map(([radius, y]) => new T.Vector2(radius, 575 - y)),
    96,
  );
  const stand = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `
      varying vec3 local;
      varying vec3 facing;
      void main(){
        local=position;
        facing=mat3(modelMatrix)*position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D photo;
      uniform vec3 orbit;
      varying vec3 local;
      varying vec3 facing;
      void main(){
        float y=575.-local.y;
        float ledge=smoothstep(601.,642.,y);
        float center=1407.-9.*ledge;
        float radius=max(length(local.xz),.1);
        float dx=facing.x/orbit.z;
        vec2 uv=vec2((center+dx)/1672.,1.-clamp(y,576.,704.)/941.);
        vec3 c=texture2D(photo,uv).rgb;
        float angle=atan(local.z,local.x+.0001);
        float seam=abs(fract(angle*1.90986)-.5);
        float cut=1.-smoothstep(.008,.023,seam);
        c*=1.-orbit.x*.56*cut;
        c+=orbit.x*.17*(1.-smoothstep(.0,.007,abs(seam-.028)));
        float edge=smoothstep(.64,1.,abs(dx)/radius);
        c*=1.-.5*orbit.x*edge;
        if(y<575.)c=vec3(.037,.045,.052);
        if(y>644. && y<646. && radius<238.)
          c=vec3(.067,.094,.11)+vec3(.16,.22,.26)*facing.z/245.;
        c+=vec3(.02,.13,.14)*orbit.x*exp(-.005*(y-669.)*(y-669.));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  scene.add(stand);
  return (angle, scale) => {
    const bearing = assembly.position;
    stand.position.copy(bearing);
    // Scale the upper assembly, but keep the seal tangent to the workbench.
    stand.scale.set(scale, (bearing.y - 235) / 131, scale);
    stand.rotation.y = angle;
    uniforms.orbit.value.y = bearing.x;
  };
}
