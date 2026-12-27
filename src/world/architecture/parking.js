import {Vector3} from 'three'
import {city,contains,segments} from '../network.js'

// Parked vehicles are scenery. Never add them to the POI or routing data.
export function furnishings(net,add,barrier){
  for(const fence of city.barriers)segments(fence.points,p=>{
    for(let u=0;u<p.length;u+=3){
      const x=p.x+u*p.dx,z=p.z+u*p.dz,d=Math.min(p.length-u,3)
      const X=x+d*p.dx,Z=z+d*p.dz
      if(net.edge(x,z)<2||net.edge(X,Z)<2||net.onRail(x,z,3))continue
      add(x,z,'panel',{x,z,X,Z,wall:fence.kind==='wall',d})
      barrier(x,z,X,Z,.08)
    }
  })
  for(const {id,points,bays} of city.parking){
    if(bays){
      for(const {x,z,yaw,car} of bays){
        if(car==null)continue
        add(x,z,'parked',{x,z,yaw,index:car})
        const dx=-Math.sin(yaw),dz=Math.cos(yaw)
        barrier(x-dx*1.39,z-dz*1.39,x+dx*1.39,z+dz*1.39,.86)
        for(const r of [-1.4,0,1.4])net.shade(x+dx*r,z+dz*r,1.42)
      }
      continue
    }
    const [x,z]=points[0],[X,Z]=points[1],yaw=Math.atan2(Z-z,X-x),dx=Math.cos(yaw),dz=Math.sin(yaw)
    const size=Math.min(60,Math.hypot(X-x,Z-z))
    for(let d=2;d<size;d+=3.16){
      const side=contains(points,x+d*dx-dz,z+d*dz+dx)?1:-1
      const a=x+d*dx-side*dz*3.1,b=z+d*dz+side*dx*3.1
      if(!contains(points,a,b)||net.edge(a,b)<3.6||net.inHouse(a,b)||Math.sin(id+d)<-.15)continue
      if(net.supports?.at(a,b).some(p=>Math.hypot(p.x-a,p.z-b)<3))continue
      let ok=true
      for(const i of [-1,1])for(const j of [-1,1]){
        const u=a+dx*i-dz*2.28*j,v=b+dz*i+dx*2.28*j
        if(!contains(points,u,v)||net.edge(u,v)<1||net.inHouse(u,v))ok=false
      }
      if(!ok)continue
      add(a,b,'parked',{x:a,z:b,yaw:yaw+(Math.cos(d*3)>0?Math.PI:0),index:Math.floor(d)%5})
      barrier(a-dz*1.39,b+dx*1.39,a+dz*1.39,b-dx*1.39,.86)
      for(const r of [-1.4,0,1.4])net.shade(a-dz*r,b+dx*r,1.42)
    }
  }
}
export function panel(mesh,{x,z,X,Z,d,wall},net){
  const a=net.terrain(x,z).height,b=net.terrain(X,Z).height
  const p=h=>new Vector3(x,a+h,z),q=h=>new Vector3(X,b+h,Z)
  const color=wall?0x837c72:0x636965
  const H=wall?2.51:2.12
  mesh.rod(p(-.23),p(H+.08),.22,0x767572)
  mesh.tri(p(0),q(0),q(H),color);mesh.tri(p(0),q(H),p(H),color)
  for(const h of [.17,H])mesh.rod(p(h),q(h),.14,h===H?0xc0c7ce:0x414246)
  if(wall&&d>2)for(let k=0;k<3;k++){
    const m=p(1.17).lerp(q(1.17),(k+.5)/3)
    for(const h of [.41,1.91]){
      mesh.rod(p(h).lerp(q(h),k/3),m,.1,0x99948a)
      mesh.rod(p(h).lerp(q(h),(k+1)/3),m,.1,0x99948a)
    }
  }
}
export function parked(mesh,{x,z,yaw,index},net){
  const y=net.terrain(x,z).height,c=Math.cos(yaw),s=Math.sin(yaw)
  const p=(u,h,v)=>new Vector3(x+c*u-s*v,y+h,z+s*u+c*v)
  const box=(u,h,v,w,H,d,col)=>mesh.box(p(u,h,v),w,H,d,yaw,col)
  const body=[0x6d2831,0x7f8989,0xc3c5bb,0x1c2c43,0x484945][index],snow=0xbac5d0
  const glass=0x17212c
  const ring=(h,w,F,B,r=.16)=>[[-w+r,-F],[w-r,-F],[w,-F+r],[w,B-r],[w-r,B],[-w+r,B],[-w,B-r],[-w,-F+r]].map(([a,b])=>p(a,h,b))
  function band(a,b,col){
    for(let j=0;j<8;j++){
      const k=(j+1)%8
      mesh.tri(a[j],a[k],b[k],col);mesh.tri(a[j],b[k],b[j],col)
    }
  }
  const wagon=index%2
  const foot=ring(.18,.78,2.13,2.08),belt=ring(.73,.876,2.22,2.16),hood=ring(.836,.83,2.14,2.09)
  const glassBase=ring(.87,.799,1.32,wagon?1.96:1.64,.07),roof=ring(1.46,.669,.58,wagon?1.61:1.16,.1)
  band(foot,belt,body);band(belt,hood,body);band(hood,glassBase,snow);band(glassBase,roof,glass)
  for(let j=0;j<8;j++)mesh.rod(glassBase[j],roof[j],.066,body)
  for(const k of [-1,1]){
    mesh.rod(p(.79*k,.86,.21),p(.67*k,1.45,.24),.09,body)
    box(.89*k,.954,-.93,.19,.13,.24,body)
    for(const d of [-1.38,1.35]){
      mesh.rod(p(k*.7,.29,d),p(k*.92,.29,d),.63,0x151619,true)
      mesh.rod(p(k*.92,.29,d),p(k*.94,.29,d),.385,0x666869,true)
    }
    box(k*.58,.63,-2.185,.37,.164,.078,0xd8d4b4)
    box(k*.58,.63,2.124,.39,.21,.08,0x811314)
    box(0,.36,k*2.14,1.54,.126,.12,0x262932)
    box(0,.51,k*2.17,.51,.11,.082,0xbdb9af)
  }
  box(0,1.48,wagon?.52:.29,1.32,.12,wagon?2.21:1.76,snow)
  box(0,.63,-2.21,.65,.135,.06,0x191819)
}
