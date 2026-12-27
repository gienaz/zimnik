import {Vector3} from 'three'
import {styles,windows} from '../facades.js'

const snow=0xc9d1d8,iron=0x464344,galvanized=0x93979b,wood=0x665040
const {min,max,abs,round,floor,sin,cos}=Math

// Narrow painted numerals, 4 by 7 local grid. Only use an address already
// present in the map, and skip plaques if a suffix cannot be reproduced.
const glyphs={
  0:'103041463717060110',1:'022027 0747',2:'01103041420747',3:'003041423313 3344463707',
  4:'30200444 3137',5:'400003334446371706',6:'300304334446371703',
  7:'004017',8:'103041423313020110 133344463717060413',9:'431302011030414417',
  'А':'072047 1434','Б':'4000073746443303','В':'00073746443303423000','/':'0740'
}
function numberPlate(address,r,face,quad,p){
  const label=address?.split(', ')[1]?.toUpperCase()
  if(!label||label.length>5||[...label].some(ch=>!glyphs[ch]))return
  const w=.15*label.length+.1
  face(r,2.24,.052,w,.275,0xc3c8ce)
  face(r,2.24,.056,w-.025,.25,0x114384)
  for(let i=0;i<label.length;i++)for(const path of glyphs[label[i]].split(' ')){
    const point=(n,a,b)=>p(r-w*.5+.075+.15*i+.026*Number(path[n])+a,2.33-.026*Number(path[n+1])+b,.062)
    for(let j=2;j<path.length;j+=2){
      const dx=path[j]-path[j-2],dy=path[j+1]-path[j-1]
      const f=.014/(Math.hypot(dx,dy)||1),a=dy*f,b=dx*f
      quad(point(j-2,-a,-b),point(j,-a,-b),point(j,a,b),point(j-2,a,b),snow)
    }
  }
}

// All ornament uses the block's existing static batch. No per-window textures,
// extra Object3Ds or individual shadow passes. Multi-storey fronts receive
// detailed reveals at pedestrian level and simplified sills above.
export function details({mesh,front,base,top,style,choice,h,net,small,obstacles,compact=false}){
  if(!front||!windows[style])return
  const {x,z,nx,nz,len,street}=front
  const yaw=Math.atan2(-nx,nz)
  const p=(r,y,d)=>new Vector3(x+nz*r+nx*d,base+y,z-nx*r+nz*d)
  const box=(r,y,d,w,t,depth,c,slope=0)=>mesh.box(p(r,y,d),w,t,depth,yaw,c,slope)
  const line=(a,b,w,c)=>mesh.rod(p(...a),p(...b),w,c)
  const quad=(a,b,c,d,tint)=>{
    mesh.tri(a,b,c,tint)
    mesh.tri(a,c,d,tint)
  }
  const face=(r,y,d,w,t,c)=>quad(p(r-w/2,y-t/2,d),p(r+w/2,y-t/2,d),
    p(r+w/2,y+t/2,d),p(r-w/2,y+t/2,d),c)
  const floorY=(r,d)=>{
    const q=p(r,0,d)
    return net.terrain(q.x,q.z).height-base
  }
  const seed=choice*131+abs(x)*.41+abs(z)*.17
  const variant=n=>.5+.499*sin(seed+n*73.09)
  const side=cos(seed)<0?-1:1
  const boards=style===0||style===8||style===9||style===1||style===12
  const trim=style===12?0x807769:boards?[0x4794a7,0xe2d9b8,0x517c95,0x6f9a83][floor(variant(7)*4)]:0xc6c3b4
  const span=top-base
  const clearance=street.dist-street.width/2
  const bays=round(len/styles[style].bay)|1,pitch=len/bays
  const [width,height,y]=windows[style]
  // Same 1.2% gutter as the facade shader.
  const sill=3.22*((256-y-height)/256-.012)/.976
  const wh=3.22*height/(256*.976),ww=pitch*width/(256*.976)
  for(let i=0;i<bays;i++){
    if(i===floor(bays/2))continue
    const r=pitch*((i+.5)-bays*.5)
    if(abs(r)<(small?.87:1.4)+ww*.5)continue
    for(let f=0;f<min(compact?1:4,h[1]);f++){
      const low=sill+3.22*f
      box(r,low-.075,.075,ww+.28,.085,.22,f?snow:trim)
      if(f||compact)continue
      box(r,low-.024,.12,ww+.19,.046,.16,snow)
      box(r,low+wh+.095,.06,ww+.28,.15,.16,trim)
      // Project the jambs and give their inner faces a permanent contact shadow.
      for(const e of [-1,1]){
        const u=r+e*(ww/2+.048)
        box(u,low+wh/2,.038,.088,wh+.12,.115,trim)
        face(u-e*.061,low+wh/2,.014,.034,wh,iron)
      }
      if(style===8||style===13){
        const peak=p(r,low+wh+.43,.14)
        mesh.tri(p(r-ww/2-.1,low+wh+.14,.14),p(r+ww/2+.1,low+wh+.14,.14),peak,trim)
        for(const e of [-1,1])mesh.rod(peak,p(r+e*(ww*.5+.16),low+wh+.13,.14),.065,snow)
      }
    }
  }

  // Downpipe with two elbows, service panel and ceramic wire feed.
  const end=(len*.5-.24)*side
  if(!compact&&len>5.5)numberPlate(h[5],side*(len*.5-.82),face,quad,p)
  if(!compact&&(!boards||variant(3)>.42)){
    line([end,span-.03,.11],[end,.36,.11],.11,galvanized)
    line([end,.36,.11],[end,.18,.33],.105,galvanized)
    for(const j of [.52,span-.53])box(end,j,.09,.16,.052,.19,iron)
  }
  if(!compact&&small&&style!==12){
    box(-end,1.58,.12,.31,.41,.25,0x989087)
    face(-end,1.64,.25,.16,.11,0x242736)
    line([-end,1.78,.075],[-end,span,.075],.034,iron)
  }
  if(!small){
    if(len>9&&clearance>2.5){
      for(const s of [-1,1]){
        box(s*1.36,1.28,1.24,.135,2.62,.155,0x8c877a)
        box(s*1.36,.34,1.24,.28,1.09,.26,0x605b54)
      }
    }
    if(style===14)for(let f=1;f<h[1];f++)box(0,3.22*f,.055,len,.12,.145,0x736860)
    return
  }

  // Recessed porches and glazed windbreaks. The centre remains open onto
  // the existing door; avoid placing a projection over a driveable lane.
  if(!compact&&clearance>2&&style!==12){
    if(style===9||style===11||variant(9)>.79){
      for(const s of [-1,1]){
        const r=s*.907
        box(r,1.24,1.29,.102,2.62,.108,trim)
        box(r,.41,.74,.099,1.15,1.24,wood)
        box(r,1.02,.74,.132,.09,1.29,trim)
        box(r,1.81,.71,.05,1.5,.065,trim)
        quad(p(r,1.06,.1),p(r,1.06,1.24),p(r,2.55,1.24),p(r,2.55,.1),0x43464a)
      }
      box(0,2.43,1.32,1.91,.27,.11,trim)
    }else if(boards){
      for(const s of [-1,1])line([s*.83,1.91,.03],[s*.83,2.56,1.02],.08,wood)
    }
    box(.49*side,1.27,.32,.045,.29,.079,0xb5a283)
    if(variant(4)>.56){
      for(let j=0;j<5;j++){
        const r=-.85+.36*j+variant(j)*.08
        mesh.tri(p(r,2.72,1.43),p(r+.054,2.72,1.43),p(r+.015,2.62-variant(j+5)*.28,1.45),0xacbdcc)
      }
    }
  }
  if(!compact&&boards&&variant(8)>.5){
    const antenna=-end
    line([antenna,span-.51,.18],[antenna,span+2.17,.18],.048,iron)
    for(let j=0;j<3;j++){
      const l=.62-.12*j
      line([antenna-l,span+1.65+j*.24,.18],[antenna+l,span+1.65+j*.24,.18],.032,galvanized)
    }
  }
  if(!compact&&variant(2)>.47&&style!==12){
    const pipe=0xc99432
    line([-len*.5,2.91,.24],[len*.5,2.91,.24],.081,pipe)
    line([end,2.91,.24],[end,.78,.24],.066,pipe)
    box(end,1.04,.24,.137,.21,.125,0x944833)
  }

  // Short yard fronts, not surveyed land boundaries. Keep clear of junctions,
  // buildings, tracks and paths to the door. Sample both slope and crossfall.
  if(clearance<4.85)return
  const depth=min(2.65+2.32*variant(5),clearance-2.14)
  const half=min(6.35,len/2+.48+variant(6))
  const kind=style===12?0:floor(variant(11)*4)
  const color=kind===0?(style===12?0x655343:0x847060):
    [0x456666,0x653d32,0x325477,0x848886,0x43604e,0x6e5145][floor(variant(12)*6)]
  for(const sign of [-1,1]){
    const start=sign*.84,stop=sign*half
    const l=half-.84,mid=sign*(half+.84)*.5
    const count=Math.ceil(l/.68)
    const clear=Array.from({length:count+1},(_,i)=>start+(stop-start)*i/count).every(r=>{
      const q=p(r,0,depth)
      return net.edge(q.x,q.z)>1.9&&!net.onRail(q.x,q.z,3)&&!net.inHouse(q.x,q.z)
    })
    if(!clear)continue
    const a=floorY(start,depth),b=floorY(stop,depth)
    const height=kind===0?1.17:kind===1?1.45:1.63+variant(13)*.22
    const rise=(b-a)*sign/l
    const y=(a+b)/2
    const gate=kind!==0&&sign===side&&l>3
    const masonry=kind===3&&style===10
    for(const [r,ground] of [[start,a],[stop,b]]){
      const w=masonry?.32:.13
      box(r,ground+height*.45,depth,w,height+ .34,w,masonry?0x864f39:iron)
      box(r,ground+height*.95+.2,depth,w+.08,.079,w+.08,snow)
    }
    if(obstacles){
      for(let i=0;i<=count;i++){
        const q=p(start+(stop-start)*i/count,0,depth)
        obstacles.insert({x:q.x,z:q.z},q.x,q.z,q.x,q.z,2)
      }
    }
    const A=min(start,stop),B=max(start,stop)
    const at=r=>y+(r-mid)*rise
    if(kind===0||kind===1&&!gate){
      for(const level of [.26,height-.2])line([A,at(A)+level,depth],[B,at(B)+level,depth],.079,color)
      const slats=Math.ceil(l/(kind===0?.217:.285))
      for(let i=0;i<slats;i++){
        if(style===12&&variant(i+17)>.71)continue
        const r=A+l*(i+.5)/slats
        const t=height+.076*sin(seed+3.4*i)
        const shift=(variant(i+9)-.5)*(style===12?.33:.06)
        const w=kind===0?.069:.023,d=depth+.048
        quad(p(r-w,at(r)-.1,d),p(r+w,at(r)-.1,d),p(r+w+shift,at(r)+t,d),p(r-w+shift,at(r)+t,d),color)
        if(kind===0)mesh.tri(p(r-w+shift,at(r)+t,d),p(r+w+shift,at(r)+t,d),p(r+shift,at(r)+t+.083,d),snow)
      }
    }else{
      box(mid,y+height*.5-.098,depth,l,height+.16,.083,color,Math.atan(rise))
      line([A,at(A)+height,depth],[B,at(B)+height,depth],.096,snow)
      if(gate){
        line([mid,y-.11,depth+.06],[mid,y+height,depth+.06],.065,iron)
        for(const r of [A+.06,B-.06])line([r,at(r)+height-.12,depth+.064],[mid,y+.11,depth+.064],.053,iron)
        box(mid,y+.88,depth+.12,.19,.12,.071,galvanized)
      }else for(let r=A+.14;r<B;r+=.19)face(r,at(r)+height*.48,depth+.045,.029,height,iron)
    }
    if(sign===1&&style!==12){
      box(start,a+1.16,depth+.164,.345,.31,.165,0x32547b)
      face(start,a+1.19,depth+.25,.254,.034,0x1b2632)
      box(start,a+1.33,depth+.161,.386,.067,.197,snow)
    }
  }
}
