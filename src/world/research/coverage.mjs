// Run from the project directory. Research artefacts are not bundled with the game.
import {writeFileSync,readFileSync} from 'node:fs'
import {city,segments,createNetwork} from '../network.js'
import {stores} from '../commercial/sites.js'
import {bumps} from '../infrastructure/bumps.js'
import {createBlocks} from '../blocks.js'
import {lamps,buildings} from '../changes.js'
import {roadsideLayout,createRoadside} from '../../roadside.js'
import {Scene} from 'three'
import references from './references.json' with {type:'json'}
import {createRouter} from '../../navigation.js'
const save=(name,data)=>writeFileSync(new URL(name,import.meta.url),JSON.stringify(data,null,1)+'\n')
const net=createNetwork(),scene=new Scene()
createRoadside(scene,{},net)
const signs=roadsideLayout(net),blocks=createBlocks(scene,{},net),route=createRouter(city.roads,city)
const size=250,cells=new Map(),streets=new Map()
for(let z=-20;z<17;z++)for(let x=-18;x<24;x++){
  const id=x+','+z
  cells.set(id,{id,status:'Unexplored',roads:[],streets:[],buildings:0,stores:[],signals:0,signs:0,bumps:[],references:[]})
}
function at(x,z){
  const cell=cells.get(Math.floor(x/size)+','+Math.floor(z/size))
  if(cell?.status==='Unexplored')cell.status='GIS'
  return cell
}
const unique=(list,x)=>{if(!list.includes(x))list.push(x)}
function touch(points,visit){
  // Split on every tile boundary in either direction; include short corner cuts.
  return segments(points,p=>{
    const steps=[0,p.length]
    for(const [a,b,d] of [[p.x,p.X,p.dx],[p.z,p.Z,p.dz]])
      for(let t=Math.ceil(Math.min(a,b)/size)*size;t<Math.max(a,b);t+=size)steps.push((t-a)/d)
    steps.sort((a,b)=>a-b)
    for(let i=1;i<steps.length;i++){
      const m=(steps[i]+steps[i-1])/2
      const cell=at(p.x+p.dx*m,p.z+p.dz*m)
      if(cell)visit?.(cell)
    }
  })
}
for(const r of city.roads){
  if(r.name&&!streets.has(r.name))streets.set(r.name,{name:r.name,ways:[],metres:0,cells:[],forward:'GIS',reverse:'GIS'})
  const street=streets.get(r.name)
  const m=touch(r.points,c=>{
    unique(c.roads,r.id)
    if(street){unique(c.streets,r.name);unique(street.cells,c.id)}
  })
  if(street){unique(street.ways,r.id);street.metres+=m}
}
for(const line of city.rails)touch(line)
for(const line of [...city.pathsOnFoot,...city.parking,...city.barriers])touch(line.points)
for(const b of buildings)at(b.x,b.z).buildings++
for(const s of stores)at(s.x,s.z).stores.push(s.id)
for(const b of bumps)at(b.x,b.z).bumps.push(b.id)
for(const s of signs){
  const c=at(s.x,s.z)
  if(!c)continue
  if(['pedestrian','signal'].includes(s.kind))c.signals++
  else c.signs+=1+s.plates.length+(s.reverse?1+s.reverse.plates.length:0)
  if(s.crown)c.signs++
}
for(const ref of references){
  const {x,z}=ref.point||buildings.find(b=>b.h[4]===ref.buildingId)
  const cell=at(x,z)
  cell.references.push(ref.id)
  if(cell.status!=='Modeled')cell.status=ref.status
}
const grid=[...cells.values()],counts={}
for(const key of ['Unexplored','GIS','Referenced','Modeled','Verified'])counts[key]=grid.filter(c=>c.status===key).length
const photographed=grid.filter(c=>c.references.length)
const roads=grid.filter(c=>c.roads.length)
const stats={size,counts,total:grid.length,withPhoto:photographed.length,photoPercent:100*photographed.length/grid.length,
 roadCells:roads.length,roadCellsWithPhoto:roads.filter(c=>c.references.length).length,streets:streets.size,lamps:lamps.length,unlit:lamps.filter(l=>!l.intensity).length}
console.log(stats)
save('coverage.json',{...stats,origin:[city.lat,city.lon],source:city.credit,snapshot:city.date,cells:grid})
save('streets.json',[...streets.values()].map(s=>({...s,metres:+s.metres.toFixed(2)})))
save('unresolved.json',{survey:'В каждом квадрате нужны актуальные проходы в обе стороны, включая вид всех перекрёстков. Отметка объекта не подтверждает весь квадрат.',
 priorities:references.map(r=>({name:r.name,request:r.check})),
 crossings:city.crossings,checkBumps:bumps.map(b=>b.id),checkSignals:[...new Set(signs.filter(s=>s.kind==='signal').map(s=>s.source))],
 storefronts:stores.map(s=>({id:s.id,name:s.name,address:s.address,need:['парковка','съезд','ночная вывеска',...(!s.facadePhoto?['фасад']:[]),...(!s.entrance?['вход']:[])]})),
 cellsWithoutVisuals:grid.filter(c=>!c.references.length).map(c=>c.id)})
const routes=stores.map(s=>{
 const [x,z]=s.access,leg=route(net.home,{x,z})
 return {id:s.id,address:s.address,access:s.access,status:s.accessStatus,metres:leg?Math.round(leg.length):null,collisionAtEnd:!!blocks.collide(x,z,.94)}
})
save('approaches.json',routes)
save('streetLights.json',{status:'estimated',source:'OSM дорожные оси и категория, параметр lit при наличии',date:city.date,
 units:lamps.map(l=>[l.id,+l.x.toFixed(2),+l.z.toFixed(2),+l.heading.toFixed(4),+l.height.toFixed(2),l.temperature,+l.intensity.toFixed(3)]),
 columns:['id','x','z','heading','height','temperature','intensity']})
console.log('Inaccessible',routes.filter(r=>r.metres==null||r.collisionAtEnd))
const html=readFileSync(new URL('map-template.html',import.meta.url),'utf8')
const data={grid,stats,references,roads:city.roads.map(r=>r.points),rails:city.rails,stores:stores.map(s=>[s.id,s.name,s.address])}
writeFileSync('proof/coverage.html',html.replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')))
