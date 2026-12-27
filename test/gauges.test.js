import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Vehicle} from '../src/physics.js'
import {createCluster} from '../src/cabin/tape.js'
import {nightLighting} from '../src/cabin/night.js'
import {Gauges,PointerSprings,drumReading,needlePositions,speedNeedle,speedTicks,auxiliary,tickPosition} from '../src/cabin/gauges.js'

function run(car,g,seconds,input){
  for(let i=0;i<seconds*120;i++){
    car.step(1/120,input)
    if(i%4===3)g.step(car.snapshot(),1/30)
  }
}
test('Printed major ticks and actual indicator positions agree, including the compressed high water range',()=>{
  for(const {marks} of auxiliary)marks.forEach((v,i)=>assert.equal(tickPosition(marks,v),i/(marks.length-1)))
  let x=-Infinity
  for(let k=0;k<=160;k++){
    const [tip,end]=speedNeedle(k)
    assert.ok(tip>x)
    if(k%20===0){
      const mark=speedTicks[k/20]
      assert.ok(Math.abs(tip-(end-tip)/8.85*1.55-mark[2])<.001)
    }
    x=tip
  }
  assert.deepEqual(speedNeedle(200),speedNeedle(160))
})
test('Free revs raise voltage, charging current and oil pressure; a short blip does not boil the engine',()=>{
  const car=new Vehicle(),g=new Gauges()
  run(car,g,2,{})
  const idle=needlePositions(g),start=g.voltage
  car.step(1/120,{manual:true,shift:-1})
  run(car,g,1,{manual:true,gas:1})
  assert.ok(g.voltage>start+.25&&g.voltage<start+.8)
  const rev=needlePositions(g)
  assert.ok(rev[0]>idle[0]+.1&&rev[2]>idle[2]+.35)
  assert.equal(g.kph,0)
  assert.ok(g.water<82)
  run(car,g,55,{manual:true,gas:1})
  assert.equal(g.water,110)
  assert.equal(needlePositions(g)[3],1)
  const hot={...g}
  g.step(car.snapshot(),0)
  assert.deepEqual({...g},hot)
  run(car,g,2,{manual:true})
  assert.ok(g.oil<1.4&&g.water>108&&g.water<110)
  run(car,g,60,{manual:true})
  assert.ok(g.water>83&&g.water<90&&g.current<0)
})
test('First gear can reach the hot stop, ordinary automatic shifts keep the engine cool and the fuel float works',()=>{
  for(const manual of [true,false]){
    const car=new Vehicle(),g=new Gauges()
    const start=g.level
    run(car,g,65,{gas:1,manual})
    assert.ok(Math.abs(g.kph-car.speed*3.6)<.2)
    if(manual)assert.equal(g.water,110)
    else assert.ok(g.water<93)
    assert.ok(g.fuel<27&&g.level<start)
  }
})
test('Mileage uses metres, with a moving red tenths drum and rollover at 100000 km',()=>{
  const drums=d=>Array.from({length:6},(_,i)=>drumReading(d,i))
  assert.deepEqual(drums(0),[0,0,0,0,0,0])
  assert.deepEqual(drums(100),[0,0,0,0,0,1])
  assert.deepEqual(drums(12345600),[1,2,3,4,5,6])
  assert.deepEqual(drums(100000000),drums(0))
  assert.ok(drums(997)[4]>.5&&drums(997)[5]>9.5)
})
test('Reverse indicates absolute road speed. Sender response is independent of frame rate at steady load',()=>{
  const readings=[]
  for(const hz of [24,60,120]){
    const g=new Gauges()
    for(let i=0;i<7*hz;i++)g.step({gear:-1,rpm:3400,throttle:.7,speed:-6},1/hz)
    assert.ok(Math.abs(g.kph-21.6)<.01)
    readings.push(g)
  }
  for(const field of ['fuel','water','current','oil','voltage','level']){
    assert.ok(Math.abs(readings[0][field]-readings[2][field])<.002,field)
  }
})
test('Needle vibration retains phase across frame rates and stops exactly on pause',()=>{
  const motion={rpm:4200,speed:18,ax:2,ay:.3,throttle:.9}
  const readings=[]
  for(const hz of [24,30,60,120,144]){
    const springs=new PointerSprings()
    for(let i=0;i<hz;i++)springs.step(motion,1/hz)
    const snap=structuredClone({...springs})
    springs.step({...motion,jolt:1},0)
    assert.deepEqual({...springs},snap)
    readings.push([...springs.offset])
  }
  for(const r of readings)assert.deepEqual(r,readings[0])
  assert.equal(new Set(readings[0]).size,5)
})
test('All five springs respond to a suspension strike and settle',()=>{
  const motion={rpm:0,speed:14,jolt:1,verticalAccel:8}
  const test=new PointerSprings(),reference=new PointerSprings()
  for(let i=0;i<3;i++){
    test.step(motion,1/60)
    reference.step({...motion,jolt:0,verticalAccel:0},1/60)
  }
  const residual=()=>test.offset.map((x,i)=>Math.abs(x-reference.offset[i]))
  assert.ok(residual().every(x=>x>.0005))
  assert.ok(Math.abs(test.offset[0])<=1.55)
  assert.ok(test.offset.slice(1).every(x=>Math.abs(x)<=.032))
  for(let i=0;i<180;i++){
    test.step({rpm:0,speed:14},1/60)
    reference.step({rpm:0,speed:14},1/60)
  }
  assert.ok(residual().every(x=>x<1e-6))
})
test('The physical cluster shares the cabin light and keeps vibration separate from its telemetry',()=>{
  // Geometry and material integration only. No canvas or WebGL in node:test.
  const pen=new Proxy(function(){return pen},{get:()=>pen})
  const root=new T.Group(),camera=new T.PerspectiveCamera()
  let update
  try{
    globalThis.document={createElement:()=>({getContext:()=>pen})}
    globalThis.Path2D=class {}
    update=createCluster(root)
  }finally{
    delete globalThis.document
    delete globalThis.Path2D
  }
  const light=nightLighting(root),baseline=new Gauges()
  const read={speed:22,rpm:3720,throttle:.71,verticalAccel:5,jolt:1}
  for(let i=0;i<60;i++){
    update(read,1/60,{distance:i*.36})
    baseline.step(read,1/60)
  }
  assert.deepEqual(update.gauges,baseline)
  const physical=[]
  let count=0
  root.traverse(o=>{
    if(!o.isMesh)return
    physical.push(o.material)
    count+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
    assert.ok(o.geometry.attributes.normal)
  })
  assert.ok(count<=1200)
  assert.ok(physical.every(mat=>mat.isMeshStandardMaterial))
  assert.equal(physical.filter(m=>m.emissiveMap).length,3)
  root.updateMatrixWorld(true)
  light.update(camera,[],false)
  const dark=physical.map(m=>m.envMapIntensity)
  light.update(camera,[new T.Vector3(-6.8,5.3,9.8)],false)
  assert.ok(physical.every((m,i)=>m.envMapIntensity>dark[i]))
})
