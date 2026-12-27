import * as T from 'three'
import {batch} from './world/street.js'

// Fixed geometry, local +Z looks at the approaching vehicle. All dimensions in metres.
const V=(x,y,z)=>new T.Vector3(x,y,z)
const caches=new WeakMap()
const metal=0x999fa4, dark=0x27292b
import {kinds,outline,size,paintPlate} from './world/infrastructure/atlas.js'
const vertexShader=`
varying vec2 st;
varying vec3 point,facing;
void main(){
  st=uv;
  point=(modelMatrix*vec4(position,1.)).xyz;
  facing=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`
const reflective=`
uniform sampler2D plate;
uniform vec3 origin,along,across,up,lamps[6],lampRGB[6];
varying vec2 st;
varying vec3 point,facing;
void main(){
  vec3 color=texture2D(plate,st).rgb;
  vec3 p=point-origin;
  float z=dot(p,along), d2=dot(p,p);
  vec2 angle=vec2(dot(p,across),dot(p,up))/max(z,1.);
  float beam=exp(-dot(angle*angle,vec2(3.6,8.)))*smoothstep(0.,2.,z)*(1.-smoothstep(56.,89.,z));
  float incidence=max(0.,-dot(facing,p)/sqrt(max(.01,d2)));
  // Glass beads return stray light above the low-beam cutoff to the driver.
  vec3 light=vec3(.009,.011,.017)+vec3(1.,.96,.9)*(2.2*incidence*beam/(1.+d2*.0019));
  for(int i=0;i<6;i++){
    vec3 l=lamps[i]-point;
    float r=dot(l,l);
    light+=lampRGB[i]*(.23+.77*max(0.,dot(facing,l)*inversesqrt(max(.01,r))))*59./(18.+r);
  }
  float dist=length(point-cameraPosition);
  float grime=fract(sin(dot(floor(point.xy*82.)+floor(point.zz*68.),vec2(12.9,18.7)))*1773.);
  color*=light*(.91+.09*grime);
  gl_FragColor=vec4(mix(vec3(.003,.0031,.0048),color/(1.+color),exp(-dist*dist*.000165)),1.);
  #include <colorspace_fragment>
}`

function posts(body,width,top){
  for(const x of width>2?[-.98,.98]:[0]){
    body.rod(V(x,-.36,-.07),V(x,top,-.07),width>2?.091:.073,metal,true)
    body.rod(V(x,-.24,-.07),V(x,.16,-.07),.144,0x55585a,true)
    for(const h of [top-.09,top-width*.33]){
      body.box(V(x,h,-.045),width>.99?.58:.24,.042,.075,0,0x75797c)
      body.rod(V(x,h-.037,-.07),V(x,h+.037,-.07),.107,0x555b60,true)
    }
  }
}
function makeSign(spec,light,back=false){
  const group=new T.Group(),body=batch()
  const faces=[]
  const main=spec.size??size(spec.kind)
  const extra=(spec.plates||[]).map(p=>({...p,kind:kinds[p.code]})).filter(p=>p.kind)
  let base=spec.height??2.02
  for(const p of extra.reverse()){
    const [w,h]=p.size??size(p.kind)
    const cy=base+h*.5
    body.box(V(0,cy,-.04),.28,.08,.09,0,metal)
    panel(p,w,h,cy)
    base+=h+.063
  }
  if(!back)posts(body,main[0],base+main[1]*.89)
  panel(spec,...main,base+main[1]/2)
  group.add(body.build(light.props))
  group.add(...faces)
  if(spec.reverse){
    const reverse=makeSign({...spec.reverse,kind:kinds[spec.reverse.code]},light,true)
    reverse.rotation.y=Math.PI
    reverse.position.z=-.14
    group.add(reverse)
  }
  return group
  function panel(spec,w,h,cy){
    // Identical outline for stamped edge, zinc back and reflective film.
    const points=outline(spec.kind).map(([x,y])=>[(x/384-.5)*w,(.5-y/384)*h])
    const face=new T.BufferGeometry(),xyz=[],uv=[]
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length]
      const at=([x,y],z)=>V(x,cy+y,z)
      body.tri(at(a,0),at(b,0),V(0,cy,0),0x95999a)
      const color=a[1]+b[1]>h*.58?0xd7dae0:0x797c7e
      body.tri(at(a,0),at(a,.032),at(b,0),color)
      body.tri(at(b,0),at(a,.032),at(b,.032),color)
      for(const [x,y] of [[0,0],b,a]){
        xyz.push(x,cy+y,.032)
        uv.push(x/w+.5,y/h+.5)
      }
    }
    face.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    face.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const plate=new T.Mesh(face,new T.ShaderMaterial({vertexShader,fragmentShader:reflective,
      uniforms:{...light.props.uniforms,plate:{value:paintPlate(light,spec,face)}}}))
    faces.push(plate)
  }
}

const phases={red:[1,0,0],redYellow:[1,1,0],green:[0,0,1],yellow:[0,1,0],blinkOff:[0,0,0]}
const signalFragment=`
uniform vec3 lit;
float stroke(vec2 q,vec2 a,vec2 b){
  vec2 v=b-a;
  return length(q-a-v*clamp(dot(q-a,v)/dot(v,v),0.,1.));
}
float person(vec2 q,bool walk){
  float stepSize=walk?.056:.013;
  float radius=length(q-vec2(walk?-.017:0.,.088))-.023;
  radius=min(radius,stroke(q,vec2(walk?-.014:0.,.05),vec2(0.,-.01))-.019);
  q.x=abs(q.x);
  radius=min(radius,stroke(q,vec2(.008,-.014),vec2(stepSize,-.094))-.011);
  radius=min(radius,stroke(q,vec2(.013,.04),vec2(walk?.065:.039,walk?.002:-.015))-.01);
  return 1.-smoothstep(-.003,.004,radius);
}

varying vec2 st;
varying vec3 point,facing;
void main(){
  vec2 p=(st-.5)*vec2(1.82,2.5);
  vec3 radiance=vec3(0.);
  float visibility=max(0.,dot(facing,normalize(cameraPosition-point)));
  float d=length(cameraPosition-point);
  vec3 red=vec3(1.,.045,.014),amber=vec3(1.,.57,.025),green=vec3(.02,1.,.41);
  for(int i=0;i<3;i++){
    vec3 lamp=i==0?red:(i==1?amber:green);
    vec2 delta=p-vec2(0.,.344*(1.-float(i)));
    #ifdef PED
      delta.y=p.y-.18*(1.-float(i));
    #endif
    float r=length(delta);
    float core=1.-smoothstep(.133,.143,r);
    #ifdef PED
      core*=person(delta,i==2);
    #endif
    float leds=mix(.74+.26*cos(delta.x*460.)*cos(delta.y*460.),.84,smoothstep(1.8,6.,d));
    float bloom=(.56*exp(-r*7.)+.12*exp(-r*4.))*(1.-smoothstep(.56,.88,r));
    radiance+=lamp*lit[i]*(1.85*core*leds+bloom)+lamp*.003*core;
  }
  radiance*=smoothstep(.02,.55,visibility)*(1.-smoothstep(65.,146.,d));
  gl_FragColor=vec4(radiance,1.);
  #include <colorspace_fragment>
}`
function makeSignal(light,ped){
  const group=new T.Group(),body=batch()
  const cy=ped?2.3:2.88,h=ped?.74:1.08
  posts(body,.46,cy+h*.43)
  body.box(V(0,cy,-.012),.41,h,.21,0,0x373a3d)
  body.box(V(0,cy,.095),.417,h-.01,.036,0,0x191b1d)
  body.box(V(0,cy+h*.5+.012,.005),.424,.027,.234,0,0xd2d7dc)
  for(const dy of ped?[-.18,.18]:[-.344,0,.344]){
    const y=cy+dy
    body.rod(V(0,y,.105),V(0,y,.138),.327,0x111315,true)
    // Curved sun hoods project farthest at the top of each lens.
    const at=(t,rim)=>V(.165*Math.sin(t),y+.165*Math.cos(t),.129+rim*(.101+.104*Math.cos(t)))
    for(let i=-10;i<10;i++){
      const a=i*.18,b=a+.18,c=Math.abs(i)<4&&dy>0?0xbfc5c9:dark
      body.tri(at(a,0),at(b,0),at(a,1),c)
      body.tri(at(b,0),at(b,1),at(a,1),c)
    }
  }
  group.add(body.build(light.props))
  const materials={}
  for(const [name,values] of Object.entries(phases)){
    materials[name]=new T.ShaderMaterial({vertexShader,fragmentShader:signalFragment,defines:ped?{PED:1}:{},
      uniforms:{lit:{value:new T.Vector3(...values)}},transparent:true,
      depthWrite:false,polygonOffset:true,polygonOffsetUnits:-2,blending:T.AdditiveBlending})
  }
  const lenses=new T.Mesh(new T.PlaneGeometry(1.82,2.5),materials.blinkOff)
  lenses.name='lenses';lenses.position.set(0,cy,.145)
  group.add(lenses)
  return {group,materials}
}

export function createTrafficModel(scene,light,spec){
  let cache=caches.get(light)
  if(!cache){cache=new Map();caches.set(light,cache)}
  const ped=spec.kind==='pedestrian',signal=spec.kind==='signal'||ped
  const key=JSON.stringify([spec.kind,spec.text,spec.limit,spec.metres,spec.height,spec.size,spec.plates,spec.reverse,spec.crown])
  if(!cache.has(key)){
    const entry=signal?makeSignal(light,ped):{group:makeSign(spec,light)}
    if(signal&&spec.crown){
      const cap=makeSign({kind:kinds[spec.crown],height:3.52},light,true)
      const arm=batch()
      arm.rod(V(0,3.16,-.07),V(0,4.13,-.07),.076,metal,true)
      entry.group.add(arm.build(light.props),cap)
    }
    cache.set(key,entry)
  }
  const {group,materials}=cache.get(key)
  const root=group.clone()
  const lenses=signal?root.getObjectByName('lenses'):null
  root.position.set(spec.x,spec.y,spec.z)
  root.rotation.y=-spec.heading
  root.scale.setScalar(spec.scale??1)
  root.userData.roadId=spec.id
  root.visible=false
  root.updateMatrixWorld(true)
  root.traverse(obj=>{obj.matrixAutoUpdate=false})
  scene.add(root)
  return (visible,phase)=>{
    root.visible=visible
    if(visible&&lenses)lenses.material=materials[phase]||materials.blinkOff
  }
}



