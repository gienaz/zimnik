import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createNetwork} from '../src/world/network.js'
import {bumps,profile,createBumps} from '../src/world/infrastructure/bumps.js'
import {Vehicle,setup} from '../src/physics.js'

const net=createNetwork()
test('GIS bumps share a physical profile with the road mesh',()=>{
  const models=[]
  createBumps({add:m=>models.push(m)},{},net)
  assert.equal(models.length,bumps.length)
  assert.equal(bumps.length,5)
  for(const b of bumps){
    const {x,z,heading,height}=b
    assert.equal(net.nearest(x,z).dist<.1,true)
    assert.equal(net.sample(x,z).bump,height)
    assert.equal(net.sample(x+Math.sin(heading),z-Math.cos(heading)).bump,0)
    const mesh=models.find(m=>m.name===b.id)
    const pos=mesh.geometry.attributes.position
    for(let i=0;i<pos.count;i+=19){
      const a=pos.getX(i),d=pos.getZ(i)
      const u=(a-x)*Math.cos(heading)+(d-z)*Math.sin(heading)
      const v=(a-x)*Math.sin(heading)-(d-z)*Math.cos(heading)
      assert.ok(Math.abs(net.sample(a,d).bump-profile(b,u,v))<1e-6)
      assert.ok(Math.abs(pos.getY(i)-net.sample(a,d).height-.002)<.0001)
    }
  }
})

test('Rear impact follows the front axle, fast rebound unloads tyres and diagonal entry rolls the body',t=>{
  const b=bumps.find(b=>b.id==='bump-1550634328')
  function cross(speed,angle=0){
    const car=new Vehicle(net.sample)
    car.reset(b.x-3*Math.sin(b.heading),b.z+3*Math.cos(b.heading),b.heading+angle)
    car.u=speed
    for(const w of car.wheels)w.omega=speed/setup.wheelRadius
    let accel=0,minLoad=Infinity,compression=0,roll=0,jolt=0
    const contact=[]
    for(let i=0;i<120*7/speed;i++){
      car.step(1/120)
      for(const [k,w] of car.wheels.entries()){
        if(w.bump>0&&contact[k]==null)contact[k]=i/120
        minLoad=Math.min(minLoad,w.load)
        compression=Math.max(compression,w.compression)
      }
      accel=Math.max(accel,car.verticalAccel)
      roll=Math.max(roll,Math.abs(car.roll-car.baseRoll))
      jolt=Math.max(jolt,car.jolt)
    }
    return {accel,minLoad,compression,roll,jolt,contact}
  }
  const slow=cross(2),fast=cross(16),angled=cross(8,.23)
  t.diagnostic(JSON.stringify({slow,fast,angled}))
  assert.ok(fast.accel>slow.accel*2&&fast.minLoad===0&&slow.minLoad>0)
  assert.ok(fast.compression>slow.compression&&fast.jolt>slow.jolt)
  assert.ok(Math.abs(fast.contact[2]-fast.contact[0]-setup.wheelbase/16)<.012)
  assert.ok(angled.contact[0]!==angled.contact[1]&&angled.roll>.005)
})
