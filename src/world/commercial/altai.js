import * as T from 'three'
import {altaiLot,onFront,signAt} from './altaiSite.js'
import {fascia} from './fronts.js'
import {lettering} from '../landmarks.js'

// An original night reconstruction. The corner chamfer, south setback and
// east wing follow the 13 surveyed outline vertices. No fixed world yaw.
export function fiveCorner(h,store,base,mesh,group,lamps,net){
  const g=h[0],height=3.22*h[1],snow=0xe1ebf5,metal=0x626665,frame=0xd0d0c9
  const red=0xb41726,green=0x548842,coal=0x252930
  const point=(i,y)=>new T.Vector3(g[i][0],base+y,g[i][1])
  for(const face of T.ShapeUtils.triangulateShape(g.map(p=>new T.Vector2(...p)),[])){
    const [a,b,c]=face
    mesh.tri(point(a,height),point(b,height),point(c,height),snow)
  }
  for(let i=0;i<g.length;i++){
    // Local +Z is outwards, so lettering reads left-to-right on every side.
    const [x,z]=g[i],[X,Z]=g[(i+1)%g.length]
    const w=Math.hypot(x-X,z-Z),yaw=Math.atan2(z-Z,x-X),c=Math.cos(yaw),s=Math.sin(yaw)
    const p=(u,y,d)=>new T.Vector3((x+X)/2+c*u-s*d,base+y,(z+Z)/2+s*u+c*d)
    const box=(u,y,d,W,H,D,color)=>mesh.box(p(u,y,d),W,H,D,yaw,color)
    const front=i===2,west=i===0,entry=front,corner=i===1
    const lit=front||west||corner
    box(0,height/2-.45,-.01,w+.04,height+.9,.15,0xc0b8a6)
    box(0,-.16,.1,w,.87,.22,0x4f5357)
    box(0,height-.02,.1,w+.08,.26,.32,metal)
    box(0,height+.155,.11,w+.09,.15,.38,snow)
    if(!lit)continue
    const n=Math.ceil(w/1.45),step=w/n
    for(let j=0;j<n;j++){
      const u=(j+.5)*step-w/2
      box(u,height-.97,.098,step-.027,1.57,.092,j%4===0?0xbeb9ad:0xd2cfc6)
      if(!corner&&j%4===1&&height>5){
        box(u,height-.99,.168,1.15,1.24,.1,frame)
        box(u,height-.99,.231,1.02,1.1,.05,0x202c37)
        box(u,height-.99,.28,.054,1.1,.054,frame)
        box(u,height-1.56,.31,1.21,.094,.31,snow)
      }
    }
    box(0,3.73,.22,w+.095,1.71,.34,red)
    box(0,2.94,.42,w+.1,.11,.09,green)
    box(0,4.59,.29,w+.15,.13,.69,snow)
    if(front||west){
      const width=Math.min(w-.56,front?10.2:9.2)
      fascia(group,west?{...store,emblem:true}:store,p(front?9:0,3.78,.407),yaw,west?1.83:width,1.49)
    }
    // Glass over a recessed trading hall, metal transoms, shelves, ticket strips.
    const bays=Math.max(3,Math.floor(w/1.67)|1),span=w/bays
    for(let j=0;j<bays;j++){
      const u=(j+.5)*span-w/2
      const door=entry&&j===Math.floor(bays/2)
      const bright=((j+2*i)%5!==1||door)
      box(u,1.52,.115,span-.05,2.55,.083,bright?[[1.15,.9,.61],[1.07,.74,.38],[1.14,.97,.73]][(i+j)%3]:0x283c46)
      box(u-span/2,1.5,.31,.083,2.82,.42,frame)
      box(u,2.34,.331,span,.078,.13,frame)
      if(door){
        for(const k of [-1,1]){
          box(u+k*span*.25,1.16,.42,span*.49,2.32,.16,coal)
          box(u+k*span*.25,1.25,.52,span*.49-.11,1.98,.05,[1.11,.84,.53])
          box(u+k*span*.25,1.13,.56,span*.49,.11,.04,red)
          box(u+k*.13,1.14,.62,.041,.55,.047,metal)
        }
      }else if(bright){
        for(let row=0;row<3;row++){
          const y=.52+row*.45
          box(u,y,.183,span,.06,.09,0x60564b)
          box(u,y+.04,.194,span,.028,.093,0xc09643)
          for(let q=0;q<6;q++){
            const k=(j*11+q*5+row*3)%7
            const t=.13+.044*k
            box(u+(q-2.5)*span/6,y+.05+t/2,.169,span*.134,t,.05,
              [0x7e533e,0x5a733d,0xc09d38,0x78635d,0xd4cbb0,0x7b3031,0x3c5257][(q+row+j)%7])
          }
        }
        box(u,2.63,.24,span*.73,.043,.075,[2.1,1.75,1.22])
      }else{
        box(u,1.43,.245,span*.73,1.36,.065,j%2?red:green)
        for(let k=0;k<4;k++)box(u,1.79-k*.175,.29,span*(k===0?.52:.36),k===0?.135:.055,.036,frame)
      }
    }
    box(0,2.83,.39,w+.06,.18,.71,metal)
    if(entry){
      box(0,3.74,.415,4.41,1.09,.11,0x423d3a)
      lettering(group,'В Х О Д',p(0,3.74,.48),-yaw,4.32,1)
      box(0,2.83,.97,4.9,.23,2.05,red)
      box(0,2.987,.97,4.96,.105,2.11,snow)
      box(0,2.701,1.78,3.99,.06,.16,[3.7,2.82,2.1])
      box(0,.015,.84,4.9,.22,1.58,0x777777)
      lettering(group,'Алтайская, 126',p(3.26,2.39,.6),-yaw,2.15,.47,true)
    }
    if(front||west){
      for(const r of [-w*.42,w*.42]){
        box(r,1.31,.44,.23,2.97,.3,0x686965)
        box(r,1.18,.62,.094,2.75,.07,0x969697)
        box(r,2.6,.68,.53,.115,.29,[1.33,1.11,.86])
      }
    }
    if(front||west){
      const bulb=p(0,2.76,entry?2.15:1.16)
      bulb.tint=entry?[1.2,.88,.54]:[.72,.48,.31]
      bulb.shop=true
      lamps.push(bulb)
    }
  }
  parking(mesh,group,net)
}

export function altaiBarriers(barrier){
  barrier(...signAt,...signAt,.084)
  barrier(...onFront(18.8,1.6),...onFront(23.6,1.6),.14)
}

function parking(mesh,group,net){
  const p=(x,z,h=0)=>new T.Vector3(x,net.terrain(x,z).height+h,z)
  for(const {x,z,yaw} of altaiLot.bays){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const mark=(u,v,h)=>p(x+c*u-s*v,z+s*u+c*v,h)
    for(const u of [-1.47,1.47]){
      for(let i=-2;i<=2;i++){
        mesh.box(mark(u,i*.88,.018),.088,.015,.86,yaw,(i+x)%3<1?0xaaa48d:0xe5ddbd)
      }
    }
    mesh.box(mark(0,-2.22,.065),2.45,.146,.2,yaw,0x989991)
    mesh.box(mark(0,-2.22,.16),2.4,.057,.21,yaw,0xcfd6de)
  }
  mesh.rod(p(...signAt,-.16),p(...signAt,3.03),.088,0x55585b,true)
  const sign=p(...signAt,2.54)
  mesh.box(sign,.94,.94,.065,1.21,0x555761)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='white';ctx.fillRect(0,0,128,128)
  ctx.fillStyle='#124299';ctx.fillRect(5,5,118,118)
  ctx.font='bold 117px Arial';ctx.fillStyle='white';ctx.textAlign='center';ctx.fillText('P',64,105)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
  const plaque=new T.Mesh(new T.PlaneGeometry(.92,.92),new T.MeshBasicMaterial({map,color:0xcccfe1}))
  plaque.userData.lettering=true
  plaque.rotation.y=-1.21
  plaque.position.copy(sign).add(new T.Vector3(-.044,0,.016))
  group.add(plaque)

}
