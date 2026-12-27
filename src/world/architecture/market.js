import {Vector3} from 'three'
import {fascia} from '../commercial/fronts.js'
import {arms} from '../infrastructure/romanova-survey.js'

// Two different shopfronts facing Partizanskaya. Panorama year 2025.
// Work in each footprint's own local frame so owner edits follow the mesh.
export function marketCorner(h,base,mesh,group,shops){
  const east=h[4]===107583343
  if(!east&&h[4]!==107583340)return false
  const [a,b,d]=h[0],angle=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(angle),s=Math.sin(angle)
  const W=Math.hypot(b[0]-a[0],b[1]-a[1]),L=Math.hypot(d[0]-b[0],d[1]-b[1])
  const p=(x,y,z)=>new Vector3(a[0]+x*c-z*s,base+y,a[1]+x*s+z*c)
  const box=(x,y,z,w,t,l,col)=>mesh.box(p(x,y,z),w,t,l,angle,col)
  const H=h[1]*3.22,red=0x9b402f,trim=0x572e2e,snow=0xd4dfe9,tin=0x939497
  const wall=east?0xd5c8a2:0xb9aaa5,side=east?-1:1,edge=east?0:W
  box(W/2,H/2-.6,L/2,W+.24,H+1.2,L+.24,wall)
  box(W/2,H-.22,L/2,W+.42,.42,L+.42,east?0x9d262a:tin)
  box(W/2,H+.11,L/2,W+.54,.23,L+.54,snow)
  // Windows are built out from the cladding with projecting snow-covered sills.
  for(let j=0;j<Math.floor(L/3.2);j++){
    const z=j*3.2+2.25
    if(z<4||z>L-1.6||(!east&&z<12))continue
    const x=edge+.21*side
    box(x,1.56,z,.16,2.84,2.85,0xede8e1)
    box(x+.1*side,1.63,z,.09,2.37,2.6,j%4===1?[.93,.48,.18]:0x202f39)
    box(x+.16*side,1.63,z,.08,2.4,.07,tin)
    box(x+.16*side,2.29,z,.08,.07,2.64,tin)
    box(x+.22*side,.46,z,.35,.1,2.74,snow)
  }
  for(let j=0;j<W-4;j+=2.5){
    const x=east?4.9+j:W-4.9-j
    if(x<1.3||x>W-1.3)continue
    box(x,1.56,-.2,2.38,2.7,.18,tin)
    box(x,1.56,-.33,2.21,2.53,.09,0x273442)
    box(x,1.56,-.4,.062,2.6,.09,tin)
    box(x,2.18,-.4,2.25,.064,.09,tin)
  }
  if(!east){
    for(let j=0;j<10;j++)for(let k=0;k<5;k++){
      const col=(j+k)%2?0x30292a:0xe2ded5
      box(W+.23,.4+k*.83,3.5+j*.83,.17,.83,.83,col)
    }
    box(W+.36,1.39,7.6,.19,2.81,2.68,trim)
    box(W+.53,1.39,7.6,.13,2.65,2.35,0x252d35)
    box(W+.65,1.39,7.6,.13,2.65,.09,tin)
    box(W+1.07,3.1,7.6,2.24,.16,4.5,snow)
    box(W+.3,4.59,7.6,.16,1.45,8.56,red)
  }else{
    const wb=shops?.find(o=>o.store.id==='wb-107583343')?.store
    if(wb){
      box(-.23,4.15,7.45,.22,1.36,7.48,0x5c2850)
      fascia(group,{...wb,signage:wb.signage||'WILDBERRIES'},p(-.37,4.15,7.45),angle+Math.PI/2,7.2,1.2)
    }
    box(-.65,3.07,7.3,1.4,.16,7,snow)
    box(7.7,2.96,-.87,7.7,.17,1.8,snow)
  }
  // Stepped corbelled brick turrets with folded sheet metal roofs.
  const X=edge-side*1.15,Z=1.1,R=2.63,Y=H+1.15,n=16
  const ring=(i,y,r)=>p(X+r*Math.sin(i*2*Math.PI/n),y,Z+r*Math.cos(i*2*Math.PI/n))
  function band(y,r,t,q,col){
    for(let i=0;i<n;i++){
      const a=ring(i,y,r),b=ring(i+1,y,r),d=ring(i,t,q),e=ring(i+1,t,q)
      mesh.tri(a,b,d,col);if(q)mesh.tri(b,e,d,col)
    }
  }
  band(-1,R,Y,R,red)
  for(let j=0;j<4;j++)band(Y-.79+j*.21,R+.05*j,Y-.57+j*.21,R+.05*(j+1),j%2?0xb15337:0x8d3d2c)
  band(.08,R+.08,.39,R+.08,trim)
  band(Y,R+.24,Y+.15,R+.24,snow)
  band(Y+.15,R+.24,Y+3.63,0,0x773c2c)
  for(let i=0;i<n;i+=2)mesh.rod(ring(i,Y+.16,R+.26),p(X,Y+3.67,Z),.075,snow)
  mesh.rod(p(X,Y+3.5,Z),p(X,Y+4.2,Z),.07,tin,true)
  return true
}

export function crossingRails(add,barrier){
  for(const {bearing,at} of arms){
    const s=Math.sin(bearing),c=Math.cos(bearing)
    for(const side of [-1,1]){
      const point=t=>[73.6-s*t+side*c*5.12,507.4+c*t+side*s*5.12]
      for(const [start,end] of [[6.7,at-2.18],[at+2.18,at+7.5]]){
        if(end-start<1)continue
        const a=point(start),b=point(end)
        add(...a,'crossRail',{a,b})
        barrier(...a,...b,.065)
      }
    }
  }
}
export function crossRail({a,b},mesh,net){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/2.35)
  const P=(j,h)=>{
    const x=a[0]+(b[0]-a[0])*j/n,z=a[1]+(b[1]-a[1])*j/n
    return new Vector3(x,net.terrain(x,z).height+h,z)
  }
  const steel=0x909293
  for(let i=0;i<=n;i++){
    mesh.rod(P(i,-.24),P(i,.89),.062,steel)
    if(i===n)break
    for(const y of [.11,.86,.89])mesh.rod(P(i,y),P(i+1,y),.044,y>.88?0xd7dbe2:steel)
    for(const y of [.11,.86])mesh.rod(P(i,y),P(i+1,.97-y),.031,steel)
  }
}
