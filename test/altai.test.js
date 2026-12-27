import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createNetwork} from '../src/world/network.js'
import {createBlocks} from '../src/world/blocks.js'
import {altaiId,altaiLot,meetingBay} from '../src/world/commercial/altaiSite.js'
import {stores} from '../src/world/commercial/sites.js'
import {searchSites} from '../src/places.js'
import {Vehicle} from '../src/physics.js'

test('Altai 126 is searchable, has a clear driveway and an accessible meeting bay',t=>{
  const net=createNetwork()
  const ctx=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:123}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}})
  globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>ctx})}
  try{
    const world=new T.Group(),mat=new T.MeshBasicMaterial()
    const blocks=createBlocks(new T.Scene(),{world,props:mat,ground:mat,facade:mat,trees:mat,update(){}},net)
    blocks.update({x:588,z:470,y:26})
    const shop=stores.find(o=>o.buildingId===altaiId)
    assert(world.getObjectByName(shop.id))
    for(const term of ['пятёрочка советская','Алтайская 126'])assert(searchSites(stores,term).includes(shop))
    assert.equal(shop.roadId,60253165)
    assert.equal(shop.facadeIndex,2)
    assert.equal(shop.accessStatus,'parkingEntrance')
    assert.equal(altaiLot.bays.length,7)
    assert.equal(meetingBay.car,undefined)
    for(const bay of altaiLot.bays){
      assert.equal(Boolean(blocks.collide(bay.x,bay.z,.94)),bay.car!=null)
      assert.equal(net.terrain(bay.x,bay.z).lot,true)
    }
    // Sweep all three body collision circles down the aisle and into the bay.
    const car=new Vehicle(net.sample)
    const free=()=>{
      for(const d of [1.22,-1.22,0]){
        const x=car.x+Math.sin(car.heading)*d,z=car.z-Math.cos(car.heading)*d
        assert(!blocks.collide(x,z,.94),'collision at '+[x,z])
      }
    }
    assert(!net.terrain(570,506).lot)
    const {x,z,yaw}=meetingBay
    car.reset(x-Math.sin(yaw)*7,z+Math.cos(yaw)*7,yaw)
    for(let i=0;i<1200&&Math.hypot(x-car.x,z-car.z)>.1;i++){
      car.step(1/120,{gas:car.speed<3?.39:0})
      free()
      assert(!car.wheels.some(w=>w.surface==='deep'))
    }
    assert(Math.hypot(x-car.x,z-car.z)<.11)
    t.diagnostic('Parked from Sovetskaya at '+car.x.toFixed(1)+', '+car.z.toFixed(1))
  }finally{delete globalThis.document}
})
