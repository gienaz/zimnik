import {spatial} from './world/network.js'
import signs from './world/infrastructure/signs.json' with {type:'json'}
import {kinds,size} from './world/infrastructure/atlas.js'
import {markings} from './world/infrastructure/markings.js'

// The heading is that of the approaching driver, clockwise from north.
// Local +Z on a panel faces the driver, hence rotation.y = -heading.
export const editableSigns=signs
export function signalPhase(seconds,axis){
  const t=(seconds+axis*29)%58
  if(t<1)return 'redYellow'
  if(t<22)return 'green'
  if(t<25)return t%1<.52?'green':'blinkOff'
  if(t<28)return 'yellow'
  return 'red'
}
export function junctionPhase(seconds,{kind,source,axis}){
  if(source!==1105800308)return signalPhase(seconds,axis)
  // Partizanskaya x Romanova. 58 s motor traffic, then an exclusive
  // pedestrian interval, including a three-second clearance.
  const t=seconds%74
  if(kind==='pedestrian'){
    if(t<59||t>=71)return 'red'
    return t<68||t%1<.52?'green':'blinkOff'
  }
  return t>=58?'red':signalPhase(t,axis)
}
export function roadsideLayout(net){
  return editableSigns.map(p=>{
    const kind=kinds[p.code]||p.kind||'priority',scale=p.scale??1
    const signal=kind==='signal'||kind==='pedestrian'
    return {height:signal?kind==='signal'?2.34:1.93:2.02,
      size:signal?kind==='signal'?[.41,1.08]:[.41,.74]:size(kind),
      support:kind==='direction'?'twin':'pole',plates:[],yellowFrame:['crossing','left','hump'].includes(kind),
      condition:'weathered',verificationStatus:'manual',...p,scale,kind,y:net.terrain(p.x,p.z).height}
  })
}
export function createRoadside(scene,light,network,model){
  const units=roadsideLayout(network),supports=spatial(16),zones=spatial(96)
  for(const unit of units){
    zones.insert(unit,unit.x,unit.z,unit.x,unit.z,140)
    for(const side of unit.kind==='direction'?[-.98,.98]:[0]){
      const x=unit.x-side*unit.scale*Math.cos(unit.heading),z=unit.z-side*unit.scale*Math.sin(unit.heading)
      supports.insert({x,z},x,z,x,z,4)
    }
  }
  network.supports=supports
  const paint=markings(scene,light,network,units)
  let last=[]
  return (car,time)=>{
    paint(car)
    const near=zones.at(car.x,car.z)
    if(last!==near){
      for(const p of last)p.set?.(false)
      last=near
    }
    for(const p of near){
      const d=(car.x-p.x)**2+(car.z-p.z)**2
      if(d>138**2){p.set?.(false);continue}
      p.set??=model(scene,light,p)
      const active=p.kind==='signal'||p.kind==='pedestrian'
      p.set(true,active?junctionPhase(time+p.source%46,p):'red')
    }
  }
}
