// Offline data preparation. See README for geographic extent and source queries.
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
const osm=JSON.parse(fs.readFileSync('cherepanovo.osm.json'))
const rel=JSON.parse(fs.readFileSync('relations.osm.json'))
const survey=JSON.parse(fs.readFileSync('supplement.osm.json'))
const dem=gunzipSync(fs.readFileSync('N54E083.hgt.gz'))
const lat=54.226101,lon=83.370468,rad=lat*Math.PI/180
const X=111412.84*Math.cos(rad)-93.5*Math.cos(3*rad)+.118*Math.cos(5*rad)
const Z=111132.92-559.82*Math.cos(2*rad)+1.175*Math.cos(4*rad)
const tenth=n=>Math.round(n*10)/10
const xy=p=>[tenth((p.lon-lon)*X),tenth((lat-p.lat)*Z)]
const roads=[],rails=[],houses=[],woods=[],water=[],places=[],crossings=[],stops=[]
const pathsOnFoot=[],barriers=[],parking=[],turns=[],gates=[],entrances=[]
for(const o of survey.elements){
  if(o.tags.amenity==='parking')parking.push({id:o.id,points:o.geometry.map(xy)})
  if(o.tags.barrier&&o.tags.motorcar!=='yes')gates.push({id:o.id,point:xy(o)})
  if(o.tags.entrance)entrances.push({id:o.id,point:xy(o)})
  if(o.tags.restriction){
    const part=role=>o.members.find(m=>m.role===role)
    if(part('via')?.type==='node')turns.push({id:o.id,from:part('from').ref,to:part('to').ref,via:xy(part('via')),type:o.tags.restriction})
  }
}
const widths={trunk:10,secondary:9,tertiary:8.6,residential:6.2,unclassified:6,service:3.3,track:3,living_street:3.4}
// Winter clear width. A paved yard or access lane does not become an arterial.
function winterRoad(t){
  const kind=t.highway,hard=['asphalt','concrete'].includes(t.surface)
  const w=parseFloat(t.width),measured=w>=3&&w<=16
  const main=(['trunk','secondary','tertiary'].includes(kind)&&(!t.surface||hard))||
    (kind==='unclassified'&&hard&&t.name==='улица Кирова')
  const narrow=measured?w<4.5:+t.lanes===1||(+t.lanes!==2&&(
    ['track','service','living_street'].includes(kind)||
    (/переулок/i.test(t.name||'')&&['dirt','grass','ground','unpaved'].includes(t.surface))))
  const tier=narrow?3:main?1:2
  const width=measured?w:tier===1?Math.max(8.6,widths[kind]):tier===2?
    (hard?6.6:Math.min(6.2,Math.max(5.7,widths[kind]))):Math.min(3.4,widths[kind])
  return {name:t.name||'',width,kind,tier,...(t.surface?{surface:t.surface}:{})}
}
const inside=([x,z])=>x>=-4500&&x<=5750&&z>=-4800&&z<=3950
const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1]
function paths(points,emit){
  let part=[]
  for(const p of points){
    if(inside(p))part.push(p)
    else {if(part.length>1)emit(part);part=[]}
  }
  if(part.length>1)emit(part)
}
for(const o of [...osm.elements,...rel.elements]){
  const t=o.tags
  if(o.type==='node'){
    const [x,z]=xy(o)
    if(t.railway==='level_crossing')crossings.push([x,z])
    if(t.highway==='bus_stop')stops.push([x,z,t.name||''])
    if(t.name&&(t.place||t.historic||t.amenity==='fuel'))places.push({x,z,name:t.name})
    continue
  }
  const raw=o.geometry||o.members.filter(m=>m.role==='outer').flatMap(m=>m.geometry)
  const g=raw.map(xy).filter((p,i,a)=>!i||!equal(p,a[i-1]))
  if(g.length<2)continue
  if(widths[t.highway]&&!t.area){
    paths(g,points=>{
      const r={id:o.id,...winterRoad(t),points}
      if(t.oneway==='yes'||t.oneway==='-1')r.oneway=t.oneway==='yes'?1:-1
      if(t.access)r.access=t.access
      if(t.lit)r.lit=t.lit
      if(t.maxspeed)r.maxspeed=t.maxspeed
      roads.push(r)
    })
  }
  if(['footway','path','pedestrian','steps'].includes(t.highway))paths(g,points=>pathsOnFoot.push({id:o.id,kind:t.highway,points}))
  if(t.barrier)barriers.push({id:o.id,kind:t.barrier,points:g})
  if(t.railway==='rail')paths(g,p=>rails.push(p))
  if(!equal(g[0],g.at(-1)))continue
  g.pop()
  if(g.length<3)continue
  if(t.building&&!['roof','ruins','cover'].includes(t.building)){
    const name=t.name||''
    const area=Math.abs(g.reduce((s,[x,z],i)=>{const [a,b]=g[(i+1)%g.length];return s+x*b-z*a},0))*.5
    const observed={188185170:[3,4],107583337:[2,3],1535215220:[1,0],106798196:[2,5]}[o.id]
    const floors=parseInt(t['building:levels'])||observed?.[0]||(t.building==='apartments'?(area<320?2:area<600?3:4):
      name==='Вокзал Черепаново'?2:name.startsWith('Администрация')?3:
      name==='Дворец культуры'?3:
      area>330&&area<2000&&!['industrial','garages'].includes(t.building)?2:1)
    const style=observed?.[1]??(
      ['garage','garages','industrial','service'].includes(t.building)?7:
      ['commercial','public','school','retail','kindergarten'].includes(t.building)?5:
      t.building==='apartments'&&floors===2?3:null)
    const house=[g,Math.min(10,Math.max(1,floors)),name]
    house.push(style,o.id,[t['addr:street'],t['addr:housenumber']].filter(Boolean).join(', '),t.building)
    houses.push(house)
    if(name&&/Вокзал|Администрация|Школа|Дворец культуры|ЦРБ|ЦУМ|Городская библиотека|Гостиница|Пятёрочка/.test(name))
      places.push({x:g[0][0],z:g[0][1],name})
  }
  if(t.natural==='wood'||t.landuse==='forest'||t.leisure==='park')woods.push(g)
  if(t.natural==='water')water.push(g)
}
// Low-pass a one arc-second grid to remove building and canopy noise.
// Grid coordinates are multiples of 50 m relative to the town node.
const heights=[],step=50,n=217
for(let j=0;j<189;j++)for(let i=0;i<n;i++){
  const a=Math.round((lon-83+(i-96)*step/X)*3600)
  const b=Math.round((55-lat+(j-100)*step/Z)*3600)
  let sum=0,weight=0
  for(let dz=-3;dz<=3;dz++)for(let dx=-5;dx<=5;dx++){
    const h=dem.readInt16BE(2*((b+dz)*3601+a+dx))
    const w=Math.exp(-.12*dx*dx-.33*dz*dz)
    if(h>-100&&h<1000){sum+=w*h;weight+=w}
  }
  if(!weight)throw Error('Missing elevation')
  heights.push(Math.round(sum/weight*10))
}
const data={credit:'© OpenStreetMap contributors, ODbL 1.0 https://www.openstreetmap.org/copyright',date:osm.osm3s.timestamp_osm_base,lat,lon,X,Z,roads,rails,houses,woods,water,places,crossings,stops}
Object.assign(data,{pathsOnFoot,barriers,parking,turns,entrances,gates,surveyDate:survey.osm3s.timestamp_osm_base})
fs.writeFileSync('src/world/city.json',JSON.stringify(data))
fs.writeFileSync('src/world/elevation.json',JSON.stringify({credit:'Mapzen Terrain Tiles, SRTM, USGS, GMTED2010, ETOPO1',n,step,heights}))
const len=roads.reduce((s,{points:p})=>s+p.slice(1).reduce((a,[x,z],i)=>a+Math.hypot(x-p[i][0],z-p[i][1]),0),0)
console.log({roads:roads.length,names:new Set(roads.map(r=>r.name).filter(Boolean)).size,km:tenth(len/1000),rails:rails.length,buildings:houses.length,woods:woods.length,water:water.length,elevation:[Math.min(...heights)/10,Math.max(...heights)/10]})
