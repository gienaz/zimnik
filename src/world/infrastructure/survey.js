/** Offline only. Run node src/world/infrastructure/survey.js after import-signs.js. */
import fs from 'node:fs'
import {placeJunction} from './romanova-survey.js'
import bumps from './speedBumps.json' with {type:'json'}
import locations from '../../signLocations.json' with {type:'json'}
import {createNetwork,city} from '../network.js'
const {sin,cos,PI,abs,hypot}=Math
const osm=JSON.parse(fs.readFileSync('cherepanovo.osm.json')).elements
const xy=({lat,lon})=>[(lon-city.lon)*city.X,(city.lat-lat)*city.Z]
const stops=osm.filter(o=>o.type==='node'&&o.tags.highway==='bus_stop')
const rail=osm.filter(o=>o.type==='node'&&o.tags.railway==='level_crossing')
export function roadsideLayout(net){
  const list=[]
  const approaches=(x,z)=>{
    const legs=[]
    for(const r of net.city.roads)for(const [i,p] of r.points.entries()){
      if(hypot(x-p[0],z-p[1])>.2)continue
      for(const q of [r.points[i+1],r.points[i-1]])if(q){
        const heading=Math.atan2(q[0]-x,z-q[1])
        if(!legs.some(a=>cos(a.heading-heading)>.98))legs.push({heading,width:r.width})
      }
    }
    return legs
  }
  function place(kind,source,x,z,leg,offset,extra={}){
    // The heading points back to approaching traffic. Stand on its right shoulder.
    const {heading:a,width}=leg
    const along=sin(a),north=cos(a)
    for(const n of [0,1.7,3.5,6,9,13,18]){
      const d=offset+(offset<0?-n:n)
      const px=x+along*d,pz=z-north*d
      const side=width/2+(kind==='direction'?2.75:1.22)
      const u=px-north*side,v=pz-along*side
      if(net.edge(u,v)<.55||net.inHouse(u,v)||net.onRail(u,v)||list.some(o=>hypot(o.x-u,o.z-v)<1.65))continue
      list.push({kind,source,x:u,z:v,heading:a+PI,...extra})
      return
    }
  }
  for(const [id,x,z] of locations.signals){
    const arms=approaches(x,z)
    for(const arm of arms){
      const axis=Number(abs(sin(arm.heading))>.707)
      const inset=Math.max(...arms.map(p=>p.width))/2+4.2
      place('signal',id,x,z,arm,inset+3.3,{axis,width:arm.width})
      if(id===300509261){
        // Р-256, 50К-14 and 50К-15. Layout is inferred from the actual destinations.
        const cities=['НОВОСИБИРСК','ЧЕРЕПАНОВО','БАРНАУЛ','СУЗУН']
        const inbound=(Math.round(arm.heading/(PI/2))+6)%4
        const text=[cities[inbound],cities[(inbound+3)%4],cities[(inbound+1)%4]]
        place('direction',id,x,z,arm,axis?54:72,{text})
      }
    }
  }
  function zebra(id,x,z,arms){
    if(!arms.length)return
    const a=arms[0]
    if(arms.length===1)arms.push({...a,heading:a.heading+PI})
    for(const leg of arms)place('crossing',id,x,z,leg,2.25)
  }
  for(const [id,x,z] of locations.crossings)zebra(id,x,z,approaches(x,z))
  // Yellow-bordered sign visible by the souvenir shop, Proletarskaya 97А/1.
  const shop=net.nearest(233.7,341.7)
  zebra('photo-97A',shop.x,shop.z,[shop])
  for(const [id,x,z,limit,heading] of locations.limits){
    const p=net.nearest(x-5*sin(heading),z+5*cos(heading))
    place('speed',id,x,z,{width:p.width,heading},-9,{limit})
  }
  for(const b of bumps){
    const p=net.nearest(b.x+5*sin(b.heading),b.z-5*cos(b.heading))
    for(const h of [b.heading,b.heading+PI]){
      place('hump',b.id,b.x,b.z,{width:p.width,heading:h},b.length/2,{date:b.sourceDate})
      const q=net.nearest(b.x+52*sin(h),b.z-52*cos(h))
      if(b.street===q.name&&q.dist<9)place('bump',b.id,q.x,q.z,{width:q.width,heading:q.heading+(cos(q.heading-h)<0?PI:0)},.1,{date:b.sourceDate})
    }
  }
  // The plate on the right at the outbound end opposes the allowed way.
  for(const o of osm)if(o.tags?.oneway==='yes'&&o.geometry&&o.tags.highway){
    const pts=o.geometry.map(xy)
    for(const reverse of [false,true]){
      const [x,z]=reverse?pts.at(-1):pts[0],[a,b]=reverse?pts.at(-2):pts[1]
      const h=Math.atan2(a-x,z-b),p=net.nearest(x+6*sin(h),z-6*cos(h))
      if(p.dist>2.5)continue
      place(reverse?'entry':'oneway',o.id,x,z,{width:p.width,heading:h+PI},-7)
    }
  }
  // Infer priority only for through arterials with a named, lower-class side road.
  const vertices=new Map()
  for(const r of net.city.roads){
    if(!r.name||r.tier===3)continue
    for(const [i,[x,z]] of r.points.entries()){
      const key=x+','+z
      if(!vertices.has(key))vertices.set(key,[])
      for(const q of [r.points[i-1],r.points[i+1]])if(q){
        vertices.get(key).push({x,z,width:r.width,heading:Math.atan2(q[0]-x,z-q[1]),tier:r.tier,name:r.name})
      }
    }
  }
  for(const arms of vertices.values()){
    const main=arms.filter(p=>p.tier===1)
    if(arms.length<3||main.length!==2||cos(main[0].heading-main[1].heading)>-.8)continue
    const {x,z}=main[0]
    if(locations.signals.some(([,a,b])=>hypot(a-x,b-z)<45))continue
    if(!arms.some(a=>a.tier===2&&!main.some(m=>m.name===a.name)))continue
    for(const arm of arms){
      const kind=arm.tier===1?'priority':'yield'
      const before=list.length
      place(kind,'junction:'+x+','+z,x,z,arm,arm.tier===1?14:8)
      if(before<list.length){
        const last=list.at(-1),p=net.nearest(last.x,last.z)
        if(p.name!==arm.name||p.dist>arm.width*.5+2)list.pop()
      }
    }
  }
  for(const o of stops){
    const [x,z]=xy(o),p=net.nearest(x,z)
    if(p.dist>25)continue
    const side=(x-p.x)*cos(p.heading)+(z-p.z)*sin(p.heading)
    place('bus',o.id,p.x,p.z,{width:p.width,heading:p.heading+(side>0?PI:0)},.1)
  }
  const visited=[]
  function warning(kind,source,x,z,offset){
    const p=net.nearest(x,z)
    if(p.dist>95||visited.some(a=>a.kind===kind&&hypot(p.x-a.x,p.z-a.z)<offset))return
    visited.push({...p,kind})
    for(const h of [p.heading,p.heading+PI]){
      const a=p.x+sin(h)*offset,b=p.z-cos(h)*offset,q=net.nearest(a,b)
      if(p.name!==q.name||q.dist>9)continue
      place(kind,source,q.x,q.z,{width:q.width,heading:q.heading+(cos(h-q.heading)<0?PI:0)},.1)
    }
  }
  for(const o of rail)warning('rail',o.id,...xy(o),52)
  for(const o of osm)if(['school','kindergarten'].includes(o.tags?.amenity)&&o.geometry){
    const coords=o.geometry.map(xy)
    const centre=i=>coords.reduce((sum,p)=>sum+p[i],0)/coords.length
    warning('children',o.id,centre(0),centre(1),61)
  }
  // Pilot junction. Pedestrian signal heads across one arm, both inward-facing.
  const [id,x,z]=locations.signals.find(([id])=>id===1105800308)
  const arm=approaches(x,z).find(a=>cos(a.heading)>.8)
  for(const sign of [1,-1]){
    const px=x+sin(arm.heading)*7.7+sign*cos(arm.heading)*(arm.width/2+1.08)
    const pz=z-cos(arm.heading)*7.7+sign*sin(arm.heading)*(arm.width/2+1.08)
    if(net.edge(px,pz)>.5&&!net.inHouse(px,pz))list.push({kind:'pedestrian',source:id,x:px,z:pz,heading:arm.heading+sign*PI/2})
  }
  return list
}
const codes={oneway:'5.5',entry:'3.1',bump:'1.17',hump:'5.20',priority:'2.1',yield:'2.4',signal:'Т.1',pedestrian:'П.1',children:'1.23',rail:'1.2',crossing:'5.19.1',bus:'5.16',direction:'6.9.1',speed:'3.24'}
const data=roadsideLayout(createNetwork()).map(o=>{
  const {kind,source}=o,code=codes[kind]
  const date=o.date|| (source==='photo-97A'?'2021-08-28':['oneway','entry','bus','priority','yield','children','speed','rail'].includes(kind)?city.date:locations.date)
  const id=kind+'-'+source+'-'+Math.round((o.heading*180/PI+360)%360)
  const reference=o.date?'speedBumps.json':source==='photo-97A'?'NGS':String(source).startsWith('junction:')?'osm/geometry':['oneway','entry','children','speed'].includes(kind)?'osm/way':'osm/node'
  return {id,...o,x:+o.x.toFixed(3),z:+o.z.toFixed(3),heading:+((o.heading+2*PI)%(2*PI)).toFixed(6),code,date,reference,verificationStatus:'estimated'}
})
placeJunction(data)
if(new Set(data.map(o=>o.id)).size!==data.length)throw Error('duplicate road object')
fs.writeFileSync('src/world/infrastructure/signs.json','[\n'+data.map(o=>JSON.stringify(o)).join(',\n')+'\n]\n')
for(const kind of Object.keys(codes))console.log(kind,data.filter(p=>p.kind===kind).length)
