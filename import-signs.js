// Node anchors from a separate Overpass export, with way-level speed changes.
import fs from 'node:fs'
import {city} from './src/world/network.js'
const read=f=>JSON.parse(fs.readFileSync(f))
const raw=read('signs.osm.json')
const fix=n=>Math.round(n*10)/10
const xy=p=>[fix((p.lon-city.lon)*city.X),fix((city.lat-p.lat)*city.Z)]
const data={credit:city.credit,date:raw.osm3s.timestamp_osm_base,signals:[],crossings:[],limits:[]}
for(const p of raw.elements){
  const kind=p.tags.highway
  if(kind==='traffic_signals'||kind==='crossing')data[kind==='crossing'?'crossings':'signals'].push([p.id,...xy(p)])
}
const ends=new Map()
for(const way of read('cherepanovo.osm.json').elements){
  const limit=Number(way.tags?.maxspeed),pts=way.geometry
  if(!limit||!pts||pts.length<2)continue
  for(const [a,b] of [[pts[0],pts[1]],[pts.at(-1),pts.at(-2)]]){
    const [x,z]=xy(a),[u,v]=xy(b),key=x+','+z
    if(!ends.has(key))ends.set(key,[])
    ends.get(key).push({id:way.id,x,z,limit,dx:u-x,dz:v-z})
  }
}
for(const list of ends.values()){
  for(const a of list){
    if(Math.abs(a.x)>4500||Math.abs(a.z)>3900)continue
    const entry=list.find(b=>b.limit>a.limit&&(a.dx*b.dx+a.dz*b.dz)<-.55*Math.hypot(a.dx,a.dz)*Math.hypot(b.dx,b.dz))
    if(entry)data.limits.push([a.id,a.x,a.z,a.limit,Math.atan2(-a.dx,a.dz)])
  }
}
fs.writeFileSync('src/signLocations.json',JSON.stringify(data,null,2)+'\n')
console.log(data)
