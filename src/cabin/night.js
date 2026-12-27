import * as T from 'three'

// Cabin space has its origin at the driver's eyes. Intersect a ray towards the
// lamp with the plane of each opening. A soft margin approximates the size of
// the luminaire, so the A-pillar and roof cast moving penumbras on the dash.
export const openings = /* glsl */`
uniform vec3 bulbLocal[2];
uniform vec2 bulbFlux;
uniform float inspection;

float opening(vec2 p, vec2 radius, float feather){
  vec2 edges=radius-abs(p);
  return smoothstep(-feather,feather,min(edges.x,edges.y));
}
float windowLight(vec3 p, vec3 d){
  float t=max(0.,p.z+.847-1.19*p.y)/max(.01,1.19*d.y-d.z);
  vec3 q=p+t*d;
  float front=opening(q.xy-vec2(.365,-.011),vec2(.678-.079*q.y,.167),.033);
  front*=smoothstep(.001,.035,1.19*d.y-d.z);
  float sideX=d.x<0.?-.37:1.10;
  t=abs(sideX-p.x)/max(.01,abs(d.x));
  q=p+t*d;
  float edge=-.818+1.13*q.y;
  float side=opening(q.zy-vec2((.17+edge)*.5,-.02),vec2((.17-edge)*.5,.172),.038);
  side*=smoothstep(.003,.04,abs(d.x));
  side*=.28+.72*smoothstep(.002,.026,abs(q.z+.635));
  t=max(.0,.308-p.z)/max(.01,d.z);
  q=p+t*d;
  float rear=opening(q.xy-vec2(.365,0.),vec2(.422,.112),.04)*smoothstep(.02,.12,d.z);
  float height=smoothstep(-.59,-.17,p.y);
  return max(front,max(side,.54*rear))*height;
}
`

// Add local lights to Three's physical BRDF, retaining the normal and roughness
// maps on the leather. No extra shadow maps or per-lamp render passes.
const illuminate = /* glsl */`
if (inspection < .5) {
  vec3 p=cabinPoint;
  for(int j=0;j<2;j++){
    if(bulbFlux[j] <= 0.) continue;
    vec3 ray=bulbLocal[j]-p;
    float light=windowLight(p,ray);
    vec3 dir=normalize(cabinToView*ray);
    float spill=.014+.048*smoothstep(-.5,-.09,p.y);
    directLight.direction=dir;
    directLight.color=vec3(1.,.48,.165)*bulbFlux[j]*(light+spill);
    directLight.visible=true;
    RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
    // Light scattered by the snow just outside the glass.
    reflectedLight.indirectDiffuse+=material.diffuseColor*vec3(.005,.0022,.0008)*bulbFlux[j]*smoothstep(-.48,-.12,p.y);
  }
}
`
export function nightLighting(root){
  const positions=[new T.Vector3(),new T.Vector3()]
  const flux=new T.Vector2()
  const inverse=new T.Matrix4()
  const uniforms={
    bulbLocal:{value:positions},bulbFlux:{value:flux},inspection:{value:0},
    worldToCabin:{value:inverse},cabinToView:{value:new T.Matrix3()}
  }
  const physical=new Map()
  root.traverse(obj=>{
    const m=obj.material
    if(!m?.isMeshStandardMaterial||physical.has(m))return
    physical.set(m,m.envMapIntensity)
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='uniform mat4 worldToCabin; varying vec3 cabinPoint;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        'cabinPoint=(worldToCabin*modelMatrix*vec4(transformed,1.)).xyz;\n#include <project_vertex>')
      shader.fragmentShader='uniform mat3 cabinToView; varying vec3 cabinPoint;\n'+openings+
        shader.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+illuminate)
    }
    m.customProgramCacheKey=()=> 'cab-window-light-v1'
  })
  const transform=new T.Matrix4()
  function update(camera,lamps,inspect){
    inverse.copy(root.matrixWorld).invert()
    uniforms.cabinToView.value.setFromMatrix4(transform.multiplyMatrices(camera.matrixWorldInverse,root.matrixWorld))
    uniforms.inspection.value=inspect?1:0
    let bounce=0
    for(let i=0;i<2;i++){
      let strength=0
      if(lamps?.[i]&&!inspect){
        const pos=positions[i].copy(lamps[i]).applyMatrix4(inverse)
        const r2=pos.lengthSq()
        strength=1.65*(1-T.MathUtils.smoothstep(r2,105,410))/(1+r2/72)
      }
      flux.setComponent(i,strength)
      bounce+=strength
    }
    for(const [material,full] of physical)
      material.envMapIntensity=full*(inspect?1:.001+.007*bounce)
  }
  return {uniforms,update}
}
