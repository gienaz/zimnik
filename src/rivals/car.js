import * as T from 'three'
import {wheel} from '../pickup.js'
import {haloTexture} from '../world/street.js'
import {buildJetta} from './jetta.js'
import {buildVaz} from './vaz.js'

const {cos,sin}=Math
function plates(body,spec,text){
  const canvas=document.createElement('canvas')
  canvas.width=512; canvas.height=112
  const c=canvas.getContext('2d')
  c.fillStyle='#edece3';c.fillRect(0,0,512,112)
  c.lineWidth=7;c.strokeStyle='#131519';c.strokeRect(4,4,504,104)
  c.fillStyle='#14161a';c.fillRect(376,3,3,105)
  c.font='bold 88px Arial';c.textAlign='center';c.fillText(text,190,86,339)
  c.font='bold 62px Arial';c.fillText('154',444,60,105)
  c.font='bold 29px Arial';c.fillText('RUS',418,93,60)
  for(let i=0;i<3;i++){c.fillStyle=['white','#124895','#ae1314'][i];c.fillRect(455,69+i*8,42,8)}
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const material=new T.MeshStandardMaterial({map,roughness:.54,emissive:0x26231c,emissiveMap:map})
  for(const front of [true,false]){
    const [y,z]=front?spec.plateFront:spec.plateRear
    const sign=new T.Mesh(new T.PlaneGeometry(.51,.111),material)
    sign.position.set(0,y,z+(front?-.004:.004))
    sign.rotation.y=front?Math.PI:0
    body.add(sign)
  }
}
function driver(body){
  const cloth=new T.MeshStandardMaterial({color:0x1b2023,roughness:.96})
  const skin=new T.MeshStandardMaterial({color:0x86624c,roughness:.9})
  const shape=new T.SphereGeometry(1,14,9)
  function part(mat,x,y,z,w,h,d,pitch=0){
    const m=new T.Mesh(shape,mat)
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.x=pitch;body.add(m)
  }
  part(cloth,-.355,.849,-.049,.235,.25,.144,.14)
  part(cloth,-.355,1,-.062,.149,.092,.145)
  part(skin,-.355,1.157,-.105,.09,.119,.109)
  part(cloth,-.355,1.222,-.089,.104,.089,.118)
  for(const d of [-1,1])part(cloth,-.355+.18*d,.866,-.228,.061,.072,.22,-.14)
}
export function rivalCar(scene,id){
  const body=new T.Group(),jetta=id==='jetta'
  const spec=(jetta?buildJetta:buildVaz)(body)
  body.name=jetta?'VW Jetta II':'ВАЗ-2106'
  scene.add(body)
  driver(body)
  plates(body,spec,jetta?'С282ВЕ':'Р099РР')
  const wheels=wheel().children.map(o=>{
    const m=new T.InstancedMesh(o.geometry,o.material,4)
    if(jetta)m.material.color.setScalar(.67)
    m.frustumCulled=false
    body.add(m)
    return m
  })
  const halo=haloTexture()
  for(const front of [true,false]){
    const light=new T.SpriteMaterial({map:halo,color:front?0xfff2d4:0xff200c,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    for(const [x,y,z] of front?spec.headlights:spec.taillights){
      const glow=new T.Sprite(light)
      glow.position.set(x,y,z+(front?-.045:.036))
      glow.scale.setScalar(front?jetta?1.8:1.28:.89)
      body.add(glow)
    }
  }
  const shadow=new T.Mesh(new T.PlaneGeometry(2.67,5.3),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p; void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p; void main(){float q=length(pow(abs(p),vec2(3.)));gl_FragColor=vec4(.002,.002,.004,.88*(1.-smoothstep(.15,1.,q)));}'
  }))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.052;body.add(shadow)
  const paint=[]
  body.traverse(m=>{
    if(m.name==='lamp')m.material.emissiveIntensity=3.5
    if(m.name==='paint'&&!m.isInstancedMesh)paint.push(m.material)
  })
  const transform=new T.Object3D()
  let spin=0
  function update(p,speed,dt,light=.4){
    body.position.set(p.x,p.y,p.z)
    body.rotation.set(p.pitch||0,-p.heading,-(p.roll||0),'YXZ')
    for(const mat of paint)mat.envMapIntensity=.43+light*1.75
    spin=(spin-speed*dt/spec.radius)%(2*Math.PI)
    for(let i=0;i<4;i++){
      const side=i%2?1:-1
      transform.position.set(side*spec.track/2,spec.radius,i<2?spec.front:spec.rear)
      transform.rotation.set(spin*side,(side<0?Math.PI:0)-(i<2?p.steer||0:0),0,'YXZ')
      transform.scale.setScalar(spec.radius/.31)
      transform.updateMatrix()
      for(const m of wheels)m.setMatrixAt(i,transform.matrix)
    }
    for(const m of wheels)m.instanceMatrix.needsUpdate=true
  }
  function apply(s,forward,lateral,t,shift=0){
    const a=s.heading
    const x=s.x+sin(a)*forward+cos(a)*lateral,z=s.z-cos(a)*forward+sin(a)*lateral
    body.visible=true
    update({x,z,y:s.y+s.pitch*forward-s.roll*lateral,heading:a-shift,pitch:s.pitch,roll:s.roll},s.speed,1/30)
  }
  return {body,update,apply}
}
