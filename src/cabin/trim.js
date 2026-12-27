import * as THREE from 'three';
import {openings} from './night.js';
import {chamfer} from './bevel.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// A batch has a single rigid transform, with local leather grain and material properties
// baked into the vertices. Each batch takes one draw call regardless of detail count.
export function makeTrim() {
  const batches = new Map();
  const uniforms = {};
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform mat4 worldToCabin;
      attribute vec2 finish;
      varying vec2 f;
      varying vec3 p, n, local;
      void main() {
        mat4 m = worldToCabin * modelMatrix;
        n = mat3(m) * normal;
        p = (m * vec4(position, 1.)).xyz;
        local = position;
        f = finish;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      ${openings}
      varying vec3 p, n, local;
      varying vec2 f;

      float grain(vec3 st) {
        st = fract(st * vec3(0.1031, 0.1030, 0.0973));
        st += dot(st, st.yxz + 33.33);
        return fract((st.x + st.y)*st.z);
      }
      void main(){
        vec3 N = normalize(n);
        vec3 V = normalize(-p);
        float nv = clamp(dot(N,V), 0., 1.);
        float up = max(0., dot(N, vec3(0., .85, -.53)));
        float albedo = f.x;
        float gloss = f.y;
        float rough = grain(floor(local * 900.)) - 0.5;
        float exposed = smoothstep(-.67,-.09,p.y);
        float rim = pow(1.0 - nv, 3.);
        float fromRoad = max(0.,dot(N,vec3(0.,.21,-.977)));
        float instrument = max(0.,1.-length((p-vec3(0.,-.19,-.735))*vec3(2.9,4.,3.2)));
        float vent = max(0.,1.-length((p-vec3(.385,-.38,-.70))*vec3(4.,3.,4.)));
        vec3 plastic = vec3(1.6,1.65,1.85) + vec3(5.,5.6,6.4)*up + vec3(7.)*fromRoad;
        plastic += gloss*(vec3(6.,6.9,8.4)*rim + 2. * up);
        plastic *= mix(.075,1.,inspection);
        for(int i=0;i<2;i++){
          if(inspection<.5 && bulbFlux[i]<=0.) continue;
          vec3 ray=inspection>.5?vec3(-.58,.55,-1.65)-p:bulbLocal[i]-p;
          vec3 L=normalize(ray);
          float amount=inspection>.5?.9:bulbFlux[i]*(.045+windowLight(p,ray));
          float diffuse=max(dot(N,L),0.);
          float shine=pow(max(dot(N,normalize(L+V)),0.),24.+gloss*60.);
          plastic+=vec3(1.,.48,.165)*amount*(2.+diffuse*35.+gloss*(shine*92.+rim*14.));
        }
        plastic *= .28 + .72 * exposed;
        plastic += vec3(2., .68, .24) * (instrument + vent) * (.27+fromRoad+rim*.25);
        plastic *= .001 * albedo * (1.0 + .35*rough);
        gl_FragColor = vec4(plastic, 1.);
        #include <colorspace_fragment>
      }`
  });
  function put(parent, geo, x, y, z, finish, rx=0, ry=0, rz=0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz)));
    g.translate(x,y,z);
    const a = new Float32Array(2*g.attributes.position.count);
    for (let i=0;i<a.length;i+=2) {
      a[i] = finish[0];
      a[i+1] = finish[1];
    }
    g.setAttribute('finish',new THREE.BufferAttribute(a,2));
    if (!batches.has(parent)) batches.set(parent,[]);
    batches.get(parent).push(g);
  }
  function box(parent, x, y, z, w, h, d, r, finish, rx,ry,rz) {
    const geo = chamfer(w,h,d,r);
    put(parent,geo,x,y,z,finish,rx,ry,rz);
  }
  function line(parent, a, b, r, finish) {
    const curve = new THREE.LineCurve3(new THREE.Vector3(...a),new THREE.Vector3(...b));
    put(parent, new THREE.TubeGeometry(curve,1,r,5,false),0,0,0,finish);
  }
  function bake() {
    for (const [parent,parts] of batches) {
      const batch = mergeGeometries(parts,false);
      parent.add(new THREE.Mesh(batch,material));
    }
    batches.clear();
  }
  return {box,line,put,bake,bindLighting:values=>Object.assign(uniforms,values)};
}
