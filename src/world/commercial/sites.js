import stores from './stores.json' with {type:'json'}
import {altaiId} from './altaiSite.js'
import {segments,city} from '../network.js'
export {stores}
const {hypot,min,max}=Math
const clean=s=>s.toLowerCase().replace(/улица|переулок|ул\.|проспект|[.,\d\s]/g,'').replaceAll('ё','е')
const round=n=>Math.round(n*100)/100
// Match the street side, not the nearest wall of a service alley.
// Keep observed coordinates separate from game estimates and car destinations.
export function assignSites(net,entries=stores){
  const buildings=new Map(city.houses.map(h=>[h[4],h]))
  const shops=new Map(),markers=[]
  const edges=[]
  for(const road of city.roads)if(!['private','no'].includes(road.access))
    segments(road.points,p=>edges.push({...p,road}))
  function frontages(poly){
    let area=0
    const sides=poly.map(([x,z],i)=>{
      const [X,Z]=poly[(i+1)%poly.length]
      area+=x*Z-z*X
      return {x:(x+X)/2,z:(z+Z)/2,len:hypot(Z-z,X-x),nx:Z-z,nz:x-X,i}
    })
    for(const s of sides){s.nx*=Math.sign(area)/s.len;s.nz*=Math.sign(area)/s.len}
    return sides.filter(s=>s.len>3)
  }
  for(const store of entries){
    const h=buildings.get(store.buildingId)
    if(!Number.isFinite(store.x)||!Number.isFinite(store.z))continue
    const sides=h&&!store.detached?frontages(h[0]):[]
    const address=clean(store.address||'')
    let best=Infinity,chosen
    const fixed=store.parkingEntrance
    for(const side of sides.length?sides:[{x:store.x,z:store.z,len:6}]){
      if(store.buildingId===altaiId&&side.i!==2)continue
      const [x,z]=fixed||[side.x,side.z]
      for(const p of edges){
        if(Math.abs(x-p.x)>p.length+160||Math.abs(z-p.z)>p.length+160)continue
        const s=max(0,min(p.length,(x-p.x)*p.dx+(z-p.z)*p.dz))
        const X=p.x+p.dx*s,Z=p.z+p.dz*s,d=hypot(X-x,Z-z)
        const face=side.i==null?1:((X-side.x)*side.nx+(Z-side.z)*side.nz)/max(.01,hypot(X-side.x,Z-side.z))
        const match=p.road.name&&address.includes(clean(p.road.name))
        const entrance=store.entrance?hypot(side.x-store.entrance[0],side.z-store.entrance[1]):0
        const score=(fixed?10000:1)*d+entrance*3+18*(1-face)+(match?0:16)-min(side.len,20)*.26
        if(score>=best||net.inHouse(X,Z))continue
        best=score
        chosen={...side,access:[round(X),round(Z)],road:p.road.id}
      }
    }
    if(!chosen)continue
    if(chosen.i==null){
      const [X,Z]=chosen.access
      const d=hypot(chosen.x-X,chosen.z-Z)||1
      chosen.nx=(X-chosen.x)/d;chosen.nz=(Z-chosen.z)/d
      if(net.edge(chosen.x,chosen.z)<1.6){
        const q=net.nearest(X,Z)
        chosen.nx=Math.cos(q.heading);chosen.nz=Math.sin(q.heading)
        chosen.x=X-chosen.nx*(q.width/2+2);chosen.z=Z-chosen.nz*(q.width/2+2)
      }
      if(store.brand==='kiosk'&&!store.detached){
        chosen.nx=.58;chosen.nz=.815;chosen.kiosk=true
      }
      markers.push({store,side:chosen})
    }else{
      if(!shops.has(h[4]))shops.set(h[4],[])
      shops.get(h[4]).push({store,side:chosen})
    }
    store.access=chosen.access
    store.accessStatus=fixed?'parkingEntrance':'estimated'
    store.roadId=chosen.road
    store.facadeIndex=chosen.i
  }
  for(const list of shops.values()){
    for(const item of list){
      const {side}=item,shared=list.filter(o=>o.side.i===side.i)
      const offset=side.len*((shared.indexOf(item)+.5)/shared.length-.5)
      side.len/=shared.length
      side.x+=offset*side.nz;side.z-=offset*side.nx
      if(item.store.buildingId===106798196){
        const entrance=buildings.get(106798196)[0][4]
        side.x=entrance[0];side.z=entrance[1]
        if(!item.store.parkingEntrance){
          const approach=net.nearest(side.x,side.z)
          item.store.access=side.access=[round(approach.x),round(approach.z)]
        }
      }
      if(item.store.buildingId===107045833){
        side.x-=13*side.nz;side.z+=13*side.nx
      }
    }
  }
  for(const marker of markers){
    const group=markers.filter(m=>m.store.x===marker.store.x&&m.store.z===marker.store.z)
    const d=(group.indexOf(marker)-(group.length-1)/2)*4.55
    marker.side.x+=d*marker.side.nz;marker.side.z-=d*marker.side.nx
  }
  return {shops,markers}
}
