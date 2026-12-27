import * as T from 'three'
import {elevation} from './network.js'

const {sin,cos,PI}=Math
// One face per sign, rendered together with the block and released when it goes out of range.
export function lettering(group,text,center,yaw,w,h,street=false){
  const canvas=document.createElement('canvas')
  canvas.width=street?512:1024;canvas.height=128
  const c=canvas.getContext('2d'),W=canvas.width
  c.fillStyle=street?'#124386':'#292b35';c.fillRect(0,0,W,128)
  c.lineWidth=4;c.strokeStyle='#e5edf4';c.strokeRect(6,6,W-12,116)
  c.font='700 80px "Segoe UI", sans-serif';c.textBaseline='middle';c.textAlign='center'
  c.fillStyle=street?'#e7edff':'#ffeac6'
  c.fillText(text,W/2,68,W-38)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:street?0xb0ad9f:0xe2d9cb})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= 1.0-smoothstep(24.,85.,1.0/gl_FragCoord.w);\n#include <opaque_fragment>')
  }
  const sign=new T.Mesh(new T.PlaneGeometry(w,h),material)
  sign.position.copy(center);sign.rotation.y=yaw
  sign.userData.lettering=true
  group.add(sign)
}
// West-facing station on the actual OSM footprint. Architectural proportions estimated from VN.ru.
export function station(mesh,group){
  const az=.0548,x=442.92,z=-398.16,y=elevation(x,z)+.15
  const p=(a,h,b)=>new T.Vector3(x+a*cos(az)+b*sin(az),y+h,z+a*sin(az)-b*cos(az))
  const box=(a,h,b,w,t,d,c,r=0)=>mesh.box(p(a,h,b),w,t,d,az,c,r)
  const snow=0xc7d1d9,roof=0x962632,cream=0xf1e7d8,gold=0xf6c369,ochre=0xdf9a39,base=0x733a34
  box(0,2,0,15.72,7,49,cream)
  box(0,1,0,15.81,3.7,49.09,ochre)
  box(0,4.05,0,15.83,2.2,49.10,gold)
  box(0,.15,0,16,1.06,49.28,base)
  box(0,.84,0,16,.33,49.23,cream)
  box(0,5.52,0,16.14,.4,49.36,cream)
  for(const s of [-1,1]){
    box(s*4,7.39,0,9.25,.35,50.4,roof,-s*.41)
    box(s*4,7.63,0,9.26,.13,50.42,snow,-s*.41)
    mesh.tri(p(-8,5.6,24.5*s),p(8,5.6,24.5*s),p(0,9.17,24.5*s),gold)
    for(const h of [2.03,2.77])box(s*7.9,6.12+(h-2)*.4,0,.07,.044,49,cream)
    for(let b=-24;b<=24;b+=3)box(s*7.9,6.14,b,.068,.9,.068,cream)
    for(const b of [-24,-16,-9,-4.2,4.2,9,16,24]){
      box(s*7.98,3.1,b,.27,5.6,.43,cream)
      box(s*8.06,5.18,b,.29,.34,.63,cream)
      box(s*8.13,3.06,b+.27,.12,5.83,.12,roof)
    }
    for(const b of [-22,-20,-18,-14,-11,-7,-5.5,5.5,7,11,14,18,20,22]){
      box(s*7.98,2.75,b,.17,3.01,1.38,cream)
      box(s*8.08,2.75,b,.08,2.76,1.17,(b+22)%3===0?0x293038:[1.44,.92,.41])
      box(s*8.15,2.75,b,.08,2.83,.065,cream)
      box(s*8.15,3.43,b,.08,.09,1.18,cream)
      box(s*8.16,1.27,b,.37,.13,1.53,snow)
    }
    for(const b of [-12.5,0,12.5]){
      const a=s*8.23
      mesh.tri(p(a,5.43,b-3.7),p(a,5.43,b+3.7),p(a,7.86,b),gold)
      for(const e of [-1,1]){
        mesh.rod(p(a,5.45,b+e*3.8),p(a,7.98,b),.37,roof)
        mesh.rod(p(a,5.7,b+e*3.8),p(a,8.2,b),.13,snow)
      }
      for(const k of [-1,0,1])box(a,6.21,b+k*.84,.13,.51,.46,0x493c39)
    }
    for(const k of [-1,0,1]){
      box(s*8.1,2.03,k*1.84,.66,2.89,1.78,cream)
      box(s*8.46,2.03,k*1.84,.09,2.73,1.59,0x403d38)
      box(s*8.53,2.37,k*1.84,.08,1.74,1.33,[1.67,1.0,.49])
      box(s*8.59,2.04,k*1.84,.08,2.74,.095,cream)
    }
    box(s*9.44,3.78,0,3.5,.22,8.67,roof)
    box(s*9.44,3.95,0,3.5,.13,8.68,snow)
    for(const b of [-3.89,3.89])box(s*10.65,1.92,b,.26,3.72,.26,cream)
    for(let k=0;k<4;k++)box(s*(9.1+k*.41),.68-k*.19,0,2.45,.23,8.38,base)
    lettering(group,'Ч Е Р Е П А Н О В О',p(s*8.37,4.73,0),s*PI/2-az,7.65,.94)
  }
}

