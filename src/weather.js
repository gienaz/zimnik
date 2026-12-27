import * as T from 'three'

// Water beads on the outside of the glass. The alpha channel stores the
// wiper angle at each droplet. A single sweep clears both arcs progressively.
function windshieldMap(){
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=768
  const ctx=canvas.getContext('2d')
  let seed=231
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const scale=canvas.width/1.53
  for(let i=0;i<9400;i++){
    const u=rand(),v=rand()
    const x=1.53*u-.4,y=.56*v
    let wipe=1
    for(const axis of [.285,.96]){
      const r=Math.hypot(x-axis,y), angle=(Math.atan2(y,axis-x)-.035)/1.26
      if(r<.586&&r>.11&&angle<1) wipe=Math.min(wipe,Math.max(.01,angle))
    }
    const edge=Math.pow(Math.max(0,1-Math.min(u,1-u,v,1-v)*9),2)
    if(rand() > (wipe===1?.27:.065)+edge*.7) continue
    const px=u*2048,py=(1-v)*768, r=(.4+rand()**3*2.5)*(1+edge)
    const light=90+rand()*165, a=Math.round(wipe*244)+10
    // Store sweep position in green, coverage and highlight strength in red and blue.
    ctx.fillStyle='rgb(45,'+a+',0)'
    ctx.beginPath();ctx.arc(px,py,r,0,Math.PI*2);ctx.fill()
    ctx.fillStyle='rgb('+light+','+a+',220)'
    ctx.beginPath();ctx.ellipse(px,py+r*.4,r*.8,r*.38,-.3,0,Math.PI*2);ctx.fill()
  }
  const tx=new T.CanvasTexture(canvas)
  tx.minFilter=T.LinearFilter
  tx.generateMipmaps=false
  return tx
}
export function createWeather(scene){
  const n=18500
  const positions=new Float32Array(n*3)
  for(let i=0;i<n*3;i++) positions[i]=Math.random()
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(positions,3))
  const lamps=Array.from({length:5},()=>new T.Vector3(900,900,900))
  const u={
    lamps:{value:lamps}, elapsed:{value:0}, car:{value:new T.Vector3()},
    heading:{value:0}, pixels:{value:640}, velocity:{value:0}
  }
  const flakes=new T.Points(geo,new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform vec3 lamps[5], car;
    uniform float elapsed,heading,pixels,velocity;
    varying vec3 tint;
    varying float alpha;
    void main(){
      vec3 seed=position;
      float t=elapsed, id=seed.y*96.;
      vec3 size=vec3(47.,12.,47.);
      vec3 motion=vec3(.46*t+.36*sin(id+1.6*t),-t*(.75+.7*seed.x),.16*t+.45*cos(id+t));
      vec3 rel=mod(seed*size+motion-car+size*.5,size)-size*.5;
      vec3 pos=car+rel;
      vec4 mv=viewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*mv;
      float d=max(.1,-mv.z);
      vec2 f=vec2(sin(heading),-cos(heading));
      float front=dot(rel.xz,f);
      float width=dot(rel.xz,vec2(-f.y,f.x));
      float rad=.005+.011*seed.z;
      float diameter=rad*pixels/d;
      gl_PointSize=clamp(diameter+abs(velocity)*.025,1.45,6.6);
      float falloff=1.-smoothstep(13.,23.,length(rel.xz));
      float cabin=smoothstep(1.,1.4,max(abs(front),abs(width)*1.35));
      float beam=smoothstep(1.,4.,front)*(1.-smoothstep(.25,.74,abs(width)/max(1.,front)))
         *(1.-smoothstep(.4,2.8,rel.y))*exp(-.07*length(rel.xz));
      float light=0.;
      for(int i=0;i<5;i++){
        vec3 diff=pos-lamps[i];
        light+=18./(10.+dot(diff,diff));
      }
      tint=vec3(.075,.08,.09)+beam*vec3(.88,.92,.99)+light*vec3(1.24,.88,.66);
      alpha=cabin*falloff*(.35+.6*seed.y)*min(1.,diameter+.22)*smoothstep(.16,.35,pos.y-car.y+1.24);
    }`,
    fragmentShader:`
    varying vec3 tint;
    varying float alpha;
    void main(){
      float d=length(gl_PointCoord-.5);
      gl_FragColor=vec4(tint,alpha*(1.-smoothstep(.09,.5,d)));
    }`
  }))
  flakes.frustumCulled=false
  flakes.renderOrder=4
  scene.add(flakes)
  const g={map:{value:windshieldMap()}, light:{value:0},sweep:{value:0},time:{value:0}}
  const glass=new T.Mesh(new T.PlaneGeometry(1.53,.56),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:g,
    vertexShader:`
    varying vec2 vUv;
    void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
    uniform sampler2D map;
    uniform float light,sweep,time;
    varying vec2 vUv;
    void main(){
      vec4 drops=texture2D(map,vUv);
      float a=drops.a*mix(.4,1.,drops.r)*(.09+.32*light);
      if(sweep>0. && drops.g<.994 && drops.g < sweep*.97+.04) a*=.03;
      vec2 m=vUv-vec2(.25,.1);
      float refl=.011*exp(-300.*m.y*m.y-49.*m.x*m.x);
      vec3 sheen=vec3(.95,.92,.85)*(.18+.8*drops.b);
      gl_FragColor=vec4(mix(sheen,vec3(.95,.44,.15),refl/(refl+a+.0001)),a+refl);
    }`
  }))
  glass.renderOrder=6
  glass.rotation.order='YXZ'
  scene.add(glass)
  // Fine film grain breaks up banding in very dark gradients, without a render target.
  const film=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:g,depthWrite:false,depthTest:false,transparent:true,
    vertexShader:'varying vec2 p; void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
    fragmentShader:`
    varying vec2 p;
    uniform float time;
    void main(){
      vec3 seed=fract(vec3(gl_FragCoord.xy,mod(floor(time*18.),41.))*.1031);
      seed+=dot(seed,seed.yzx+33.33);
      float n=fract((seed.x+seed.y)*seed.z);
      float v=.21*smoothstep(.42,2.,dot(p,p));
      gl_FragColor=vec4(vec3(.0041*n*n/(.009+v)),.009+v);
    }`
  }))
  film.frustumCulled=false
  film.renderOrder=100
  scene.add(film)
  let swept=0, age=0
  return {
    glass,film,
    update(s,view,lights,width,dt,root){
      u.elapsed.value=g.time.value=view.time
      u.heading.value=s.heading
      u.velocity.value=s.speed
      u.pixels.value=width*.5
      u.car.value.set(s.x,s.y+1.24,s.z)
      for(let i=0;i<lamps.length;i++) if(lights[i]) lamps[i].copy(lights[i])
      glass.visible=view.mode!==3
      glass.position.set(.365,.0055,-.845).applyQuaternion(root.quaternion).add(root.position)
      glass.quaternion.copy(root.quaternion)
      glass.rotateX(.87)
      if(view.wiper>0){swept=Math.max(swept,view.wiper);age=0}
      else if((age+=dt)>36) swept=0
      g.sweep.value=swept
      g.light.value=view.light
    }
  }
}
