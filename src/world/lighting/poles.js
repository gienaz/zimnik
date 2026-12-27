import {Vector3} from 'three'
import {elevation,spatial,segments,city} from '../network.js'
import {changes,lamps} from '../changes.js'

// No lamp nodes in the source extract. All generated positions are estimates.
// IDs use the OSM way and distance along it, independent of tile loading order.
export function layoutLights(net,add,barrier){
  const poles=spatial(32),used=new Set()
  lamps.length=0
  function install(spec,previous,label){
    const edit=changes.get(spec.id)
    used.add(spec.id)
    if(edit?.deleted)return null
    const lamp=edit?{heading:0,intensity:1,temperature:'led',...spec,...edit,verificationStatus:'manual'}:spec
    const {x,z,height,heading,temperature,intensity}=lamp
    lamps.push(lamp)
    const y=elevation(x,z),dx=Math.sin(heading),dz=-Math.cos(heading)
    const bulb=new Vector3(x+dz*2.65,y+height,z-dx*2.65)
    const tint=temperature==='led'?[.57,.78,1]:temperature==='warm'?[1,.71,.41]:[1,.439,.118]
    bulb.tint=tint.map(v=>v*intensity)
    const pole={x,z,y,dx,dz,bulb,height,intensity,temperature}
    poles.insert(pole,x,z,x,z,20)
    const wire=previous&&Math.hypot(previous.x-x,previous.z-z)<67?previous:null
    add(x,z,'lamp',{pole,wire,label})
    barrier(x,z,x,z,.17)
    return pole
  }
  const sections=new Set()
  for(const road of city.roads){
    if(['track','service','trunk'].includes(road.kind)||road.lit==='no')continue
    const section=sections.has(road.id)?road.id+'-'+road.points[0].join('_'):road.id
    sections.add(road.id)
    let state=road.id,prev=null,count=0
    const random=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296
    const interval=road.width>=8?35:road.lit==='yes'?38:road.tier===3?67:51
    const family=random(),side=random()>.72?-1:1
    let next=6+random()*12
    segments(road.points,p=>{
      for(;next<p.start+p.length;next+=interval*(.76+.54*random())){
        const s=next-p.start,d=(road.width/2+1.6+random()*.8)*side
        const x=p.x+p.dx*s-p.dz*d,z=p.z+p.dz*s+p.dx*d
        const temperature=(random()<.19?random():family)<.29?'led':family>.81?'warm':'sodium'
        const intensity=random()<(road.lit==='yes'?.02:road.tier===3?.25:.084)?0:.66+random()*.38
        const height=6.6+random()*1.3
        if(road.id===60253165&&net.terrain(x,z).lot)continue
        if(net.edge(x,z)<1.35||net.inHouse(x,z)||net.onRail(x,z)||poles.at(x,z).some(b=>Math.hypot(x-b.x,z-b.z)<19)||
           net.supports?.at(x,z).some(b=>Math.hypot(x-b.x,z-b.z)<3))continue
        prev=install({id:'lamp-'+section+'-'+Math.round(next*10),x,z,height,intensity,temperature,
          heading:Math.atan2(p.dx*side,-p.dz*side),verificationStatus:'estimated'},prev,count++?'':road.name)
      }
    })
  }
  for(const entry of changes.values())if(entry.kind==='lamp'&&!used.has(entry.id))install(entry)
}
