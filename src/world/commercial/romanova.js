import {Vector3} from 'three'
import {elevation} from '../network.js'
import {fascia} from './fronts.js'

// Arenda Maria-Ra record 2090. Construction axes follow the two OSM walls,
// with the photographed canopy centred on entrance node 2108768990.
export function mall(h,shops,mesh,group,base,lamps){
  const g=h[0],[x,z]=g[4],yaw=Math.atan2(g[3][1]-z,g[3][0]-x)
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const p=(r,y,d)=>new Vector3(x+c*r-s*d,base+y,z+s*r+c*d)
  const box=(r,y,d,w,t,l,col,tilt=0)=>mesh.box(p(r,y,d),w,t,l,yaw,col,tilt)
  const snow=0xd7dce4,grey=0x818489,white=0xd5d2c3,green=0x006359,yellow=0xf3b521,frame=0xc8ced0
  const shop=id=>shops.find(entry=>entry.store.brand===id)?.store
  function sign(id,r,y,d,w,t,angle=yaw,signage){
    const o=shop(id)
    if(o)fascia(group,{...o,signage:o.signage||signage},p(r,y,d),angle,w*(o.scale||1),t)
  }
  function light(r,y,d,tint){
    const b=p(r,y,d);b.tint=tint;b.shop=true;lamps.push(b)
  }
  function glass(r,y,w,t,d){
    box(r,y,d,w+.22,t+.19,.11,frame)
    const n=Math.round(w/1.28)
    for(let j=0;j<n;j++){
      const u=r+w*((j+.5)/n-.5)
      box(u,y,d+.07,w/n-.077,t,.055,j%4===1?[1.01,.82,.52]:0x293846)
      box(u,y+.28*t,d+.12,w/n,.061,.06,frame)
    }
  }
  // Ribbed cladding and tiled band around the eastern corner.
  box(-1,3.85,.32,38.54,8.81,.66,white)
  box(-1,-.24,.76,38.61,2.31,.26,0x52504d)
  box(0,-.43,1.72,10.75,.83,1.13,0x50504a)
  box(0,-.15,2.32,6.78,.34,2.59,0x828888)
  box(0,-.24,3.83,6.84,.28,.55,0xabb1bb)
  for(let i=0;i<26;i++){
    const u=-19.55+1.49*i
    box(u,7.66,.99,1.467,1.68,.85,grey)
    if(i%5===0||i===23)box(u,3.93,.81,1.49,6.1,.73,grey)
  }
  box(-1,8.53,.99,38.91,.12,1.05,snow)
  for(const k of [-1,1])for(const i of [0,1]){
    const r=k*(7.72+i*7.35)
    glass(r,5.54,5.32,2.13,.83)
    glass(r,2.03,5.35,1.84,.83)
    box(r,3.77,1.04,5.55,1.22,.14,i?0x506b6c:0xab7b33)
    for(let j=0;j<4;j++)box(r-1.8+j*1.2,3.77,1.13,1.03,.56,.046,i?0xacb0a9:0xe5cf86)
  }
  // Portal panels, sun emblem, segmented curved roof and glazed vestibule.
  for(let i=0;i<7;i++){
    for(let j=0;j<7;j++){
      if(i>0&&i<6&&j<4)continue
      box((i-3)*1.54,.62+j*1.48,1.38,1.523,1.464,1.58,i===0||j>=5?green:yellow)
    }
  }
  glass(-.42,4.73,5.98,2.04,1.13)
  box(0,1.46,1.56,6.62,3.15,1.91,0x243032)
  glass(0,1.46,6.14,3.07,2.5)
  for(const k of [-1,1]){
    box(k*.72,1.17,2.72,1.41,2.48,.13,white)
    box(k*.72,1.19,2.81,1.28,2.29,.046,0x3f4a46)
    box(k*.13,1.24,2.87,.051,.4,.07,0xababaa)
    box(3.25*k,1.53,1.88,.1,3.13,1.49,frame)
  }
  for(let j=-10;j<10;j++){
    const a=j*.1,b=(j+1)*.1
    const point=(u,d,y)=>p(Math.sin(u)*4.05,1.03+Math.cos(u)*4.05+y,d)
    for(const [dy,col] of [[0,green],[.087,snow]]){
      const A=point(a,1.1,dy),B=point(b,1.1,dy),C=point(b,3.45,dy),D=point(a,3.45,dy)
      mesh.tri(A,B,C,col);mesh.tri(A,C,D,col)
    }
    mesh.tri(p(0,3.14,3.4),point(a,3.4,0),point(b,3.4,0),white)
    mesh.rod(point(a,3.45,0),point(b,3.45,0),.102,frame)
  }
  const sun=p(0,9.55,2.28)
  for(let i=0;i<16;i++){
    const ray=(u,r)=>p(Math.sin(u)*r,9.55+Math.cos(u)*r,2.3)
    mesh.tri(sun,ray(i*.3927,.65),ray((i+1)*.3927,.65),0xffb32e)
    mesh.tri(ray(i*.3927,.64),ray((i+.5)*.3927,.89),ray((i+1)*.3927,.64),0xe17521)
  }
  sign('maria',0,8.07,2.211,8.76,1.37,yaw,'МАРИЯ-РА')
  sign('novex',7.84,7.62,1.46,4.94,1.31,yaw,'НОВЭКС')
  sign('econom',-10.24,3.8,1.31,5.75,1.11)
  sign('dns',-7.1,5.78,1.19,3.34,1.32,yaw,'DNS')
  for(let i=0;i<5;i++){
    box(4.63,4.02+i*.55,2.22,1.44,.5,.13,[0x6b4141,0xe1b561,0xe8dfc7,0xc24134,0x26664a][i])
    box(4.63,4.02+i*.55,2.31,1.01,.109,.03,0xf9ebd2)
  }
  box(18.7,3.7,-11.38,.94,9.09,22.95,white)
  for(let j=0;j<15;j++){
    box(19.17,7.65,-.76-j*1.5,.78,1.69,1.478,j<11?grey:green)
    if(j>1&&j<12){
      box(19.22,5.81,-.76-j*1.5,.17,2.1,1.44,frame)
      box(19.36,5.81,-.76-j*1.5,.15,1.96,1.31,0x26343a)
    }
  }
  box(19.37,3.79,-8.53,.22,1.76,12.43,0xef732b)
  sign('dns',19.53,3.8,-8.53,12.19,1.56,yaw-Math.PI/2,'DNS   БЫТОВАЯ ТЕХНИКА')
  sign('maria',19.63,7.64,-6.01,9.2,1.58,yaw-Math.PI/2,'МАРИЯ-РА')
  for(const i of [-15,-5,7,16]){
    const a=p(i,0,9.6),ground=elevation(a.x,a.z)
    a.y=ground-.18
    const b=a.clone();b.y=ground+3.88
    mesh.rod(a,b,.106,green,true)
    for(let k=-5;k<=5;k++){
      const mid=b.clone();mid.y+=.24+k*.046
      const d=.49*Math.sqrt(1-(k/5.5)**2)
      mesh.rod(mid,mid.clone().add(new Vector3(0,.048,0)),d,[2.7,2.09,1.29],true)
    }
    b.y+=.32;b.tint=[.55,.49,.31];b.shop=true;lamps.push(b)
  }
  light(0,4.2,5,[.98,.84,.57]);light(6,7,4,[.52,.67,.75])
  for(let k=0;k<3;k++){
    const r=6.1+k*.64
    mesh.rod(p(r,-.38,2.1),p(r,.64,2.1),.061,0x343838,true)
    mesh.rod(p(r,.64,2.1),p(r,.64,3.1),.061,0x343838,true)
    mesh.rod(p(r,-.38,3.1),p(r,.64,3.1),.061,0x343838,true)
  }
  box(4.16,.2,2.68,.49,1.04,.53,0x2d342b)
  box(4.16,.74,2.68,.55,.09,.58,0x12171a)
  light(21,5,-4,[.65,.47,.26])
}

export function foodKiosk({store:o,side:{x,z}},mesh,group){
  const yaw=-.64,y=elevation(x,z)+.14,c=Math.cos(yaw),s=Math.sin(yaw)
  const p=(r,h,d)=>new Vector3(x+c*r-s*d,y+h,z+s*r+c*d)
  const box=(r,h,d,w,t,l,col)=>mesh.box(p(r,h,d),w,t,l,yaw,col)
  box(0,1.26,0,6.44,3.04,3.24,0x77777b)
  box(0,2.89,0,6.68,.17,3.48,0xcfd7df)
  for(let i=-3;i<=3;i++)box(i,1.33,1.63,.985,2.87,.068,0x999a9f)
  for(const r of [-2,.14,1.94]){
    box(r,1.61,1.7,1.62,1.33,.125,0x363c41)
    if(r===1.94)for(let i=0;i<18;i++)box(r,1+i*.07,1.78,1.55,.059,.06,0x9c9b96)
    else box(r,1.7,1.79,.9,.76,.075,0x835a35)
  }
  box(-.85,1.04,1.83,.93,2.22,.11,0x273337)
  fascia(group,o,p(0,2.59,1.79),yaw,5.48,.6)
}
