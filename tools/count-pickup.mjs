// The same factories as the game, but no DOM or GPU needed to count geometry.
import {Scene,PerspectiveCamera} from 'three'
import {createCabin} from '../src/cabin.js'
import assert from 'node:assert/strict'
import {ambient} from '../src/pickup/ao.js'
import {pickupShell} from '../src/pickup.js'
const mock=new Proxy(function(){return mock},{
  get(_,k){
    if(k==='createImageData'||k==='getImageData')return (w,h)=>({data:new Uint8ClampedArray(w*h*4)})
    if(k==='measureText')return ()=>({width:32})
    if(k==='then')return undefined
    return mock
  }
})
globalThis.document={createElement:()=>({getContext:()=>mock}),createElementNS:()=>({addEventListener(){}})}
globalThis.Path2D=class {constructor(){return mock}}
globalThis.location={search:''}
const car=createCabin(new Scene(),new PerspectiveCamera(),{rear:null,left:null})
pickupShell().build({add(mesh){
  if(ambient[mesh.name])assert.equal(mesh.geometry.attributes.position.count,atob(ambient[mesh.name]).length,
    'Vertex count changed, rebake AO with node tools/bake-pickup.mjs')
}}, {})
assert.equal(car.exterior.getObjectByName('Clear rear lenses').material.transparent,true)
assert.equal(car.exterior.getObjectByName('wheel-black').count,4)
for(const part of [car.root,car.exterior])part.traverse(o=>{
  if(!o.isMesh)return
  const geo=o.geometry
  for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite),'Invalid attribute '+o.name)
  if(geo.index)assert(geo.index.array.every(i=>i<geo.attributes.position.count),'Invalid index '+o.name)
})
let total=0
function count(o){
  let n=o.isMesh?(o.geometry.index||o.geometry.attributes.position).count/3*(o.isInstancedMesh?o.count:1):0
  for(const child of o.children)n+=count(child)
  return n
}
for(const key of ['root','exterior']){
  const part=car[key]
  total+=count(part)
  console.log(key,count(part))
  for(const obj of part.children)console.log('  ',obj.name||obj.material?.color?.getHexString()||obj.type,count(obj))
}
console.log('Total triangles including every wheel and all hidden cockpit parts:',total)
assert(total<=70000,'Pickup exceeded 70k triangles')
