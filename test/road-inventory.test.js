import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3,MeshBasicMaterial} from 'three'
import {createNetwork} from '../src/world/network.js'
import {createRoadside,roadsideLayout,junctionPhase} from '../src/roadside.js'
import {createTrafficModel} from '../src/trafficModels.js'
import {kinds} from '../src/world/infrastructure/atlas.js'
import bumps from '../src/world/infrastructure/speedBumps.json' with {type:'json'}

const net=createNetwork(),objects=roadsideLayout(net)
test('Geographic anchors, opposing approaches and the hand-editor share a sign inventory',()=>{
  assert.equal(new Set(objects.map(p=>p.id)).size,objects.length)
  for(const p of objects){
    assert.equal(kinds[p.code],p.kind)
    assert.ok(p.reference&&p.date&&p.source&&p.verificationStatus)
    assert.ok(Number.isFinite(p.heading)&&p.size.every(v=>v>0))
  }
  for(const b of bumps)for(const kind of ['bump','hump']){
    const pair=objects.filter(p=>p.source===b.id&&p.kind===kind)
    assert.equal(pair.length,2)
    assert.ok(Math.cos(pair[0].heading-pair[1].heading)<-.95)
  }
})
test('Pedestrian phase has no permissive motor movement or amber, even during flashes',()=>{
  const junction=objects.filter(o=>o.source===1105800308)
  let greens=0
  for(let k=0;k<1480;k++){
    const green=junction.filter(o=>o.kind==='pedestrian').some(p=>junctionPhase(k/10,p)==='green')
    if(!green)continue
    greens++
    for(const p of junction.filter(o=>o.kind==='signal'))assert.equal(junctionPhase(k/10,p),'red')
  }
  assert.ok(greens>180)
})
test('Three.js geometry streams near the car, uses a shared atlas and faces incoming traffic',()=>{
  // Test shape generation only. A no-op canvas does not validate rendered pixels.
  const context=new Proxy({},{get:()=>()=>{}})
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try{
    const scene=new Scene(),light={props:new MeshBasicMaterial()}
    const update=createRoadside(scene,light,net,createTrafficModel)
    const near=p=>scene.children.find(o=>o.userData.roadId===p.id)
    const atlas=new Set()
    for(const p of objects){
      update(p,60)
      const root=near(p)
      assert.ok(root.visible)
      const facing=root.getWorldDirection(new Vector3())
      assert.ok(facing.dot(new Vector3(Math.sin(p.heading),0,-Math.cos(p.heading)))<-.999)
      const face=root.children[1]
      if(face.name==='lenses')continue
      atlas.add(face.material.uniforms.plate.value)
      assert.ok(face.geometry.attributes.position.array.every(Number.isFinite))
    }
    assert.equal(atlas.size,1)
    update({x:1e5,z:1e5},0)
    assert.ok(scene.children.every(o=>!o.visible))
  }finally{delete globalThis.document}
})
