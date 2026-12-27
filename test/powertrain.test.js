import test from 'node:test'
import assert from 'node:assert/strict'
import { Vehicle, setup } from '../src/physics.js'

const dt=1/120
const road=grip=>new Vehicle(()=>({height:0,surface:'snow',grip}))
const forward={manual:true,gas:1}
function drive(car,ticks,input){
  for(let n=0;n<ticks;n++)car.step(dt,input)
}

test('Steering takes up 20° from centre and 40° after reversal, in both directions',()=>{
  const {ratio,play}=setup.steering
  assert.equal(ratio,16.12)
  assert.equal(play,Math.PI/9)
  for(const dir of [1,-1]){
    const car=new Vehicle()
    drive(car,6,{steer:dir})
    assert.equal(car.steer,0)
    assert.ok(car.wheelAngle*dir>0.27&&car.wheelAngle*dir<play)
    drive(car,60,{steer:dir})
    assert.ok(Math.abs((car.wheelAngle-car.steer*ratio)*dir-play)<1e-7)
    const {wheelAngle,steer}=car
    drive(car,13,{steer:-dir})
    assert.ok((wheelAngle-car.wheelAngle)*dir>0.64)
    assert.equal(car.steer,steer)
    drive(car,1,{steer:-dir})
    assert.ok(car.steer*dir<steer*dir)
    assert.ok(Math.abs((car.wheelAngle-car.steer*ratio)*dir+play)<1e-7)
    drive(car,60,{})
    assert.equal(car.wheelAngle,0)
    assert.equal(car.steer,0)
  }
})

test('Neutral allows free revving, manual reverse keeps throttle and brake functions',()=>{
  const car=road(1)
  car.step(dt,{manual:true,shift:-1})
  drive(car,120,forward)
  assert.equal(car.gear,0)
  assert.equal(car.clutch,0)
  assert.equal(car.speed,0)
  assert.ok(car.rpm>5000)
  car.step(dt,{manual:true,shift:-1})
  drive(car,180,forward)
  assert.equal(car.gear,-1)
  assert.ok(car.speed<-1)
  car.step(dt,{manual:true,shift:1})
  car.step(dt,{manual:true,shift:1})
  assert.equal(car.gear,0,'cannot engage first while rolling backwards')
  drive(car,240,{manual:true,brake:1})
  assert.equal(car.speed,0)
  car.step(dt,{manual:true,shift:1})
  drive(car,200,forward)
  assert.ok(car.speed>1)
  car.step(dt,{manual:true,shift:-1})
  car.step(dt,{manual:true,shift:-1})
  assert.equal(car.gear,0,'reverse lockout while travelling forward')
  car.step(dt,{gas:1})
  assert.equal(car.gear,1,'automatic mode re-engages a suitable gear')
})

test('Manual transmission holds each gear and rejects an over-rev downshift',()=>{
  const car=road(1.22)
  drive(car,9*120,forward)
  assert.equal(car.gear,1)
  assert.ok(car.speed*3.6>45&&car.speed*3.6<48)
  car.step(dt,{...forward,shift:1})
  assert.equal(car.clutch,0)
  drive(car,8*120,forward)
  assert.equal(car.clutch,1)
  assert.equal(car.gear,2)
  assert.ok(car.speed*3.6>75)
  car.step(dt,{manual:true,shift:-1})
  assert.equal(car.gear,2)
  car.step(dt,{...forward,shift:1})
  drive(car,16*120,forward)
  assert.equal(car.gear,3)
  car.step(dt,{...forward,shift:1})
  drive(car,60*120,forward)
  assert.equal(car.gear,4)
  assert.ok(Math.abs(car.speed*3.6-120)<2)
  assert.equal(setup.engine.finalDrive,4.22)
  assert.equal(setup.engine.gears[3],1)
  assert.ok(Math.abs(car.rpm-4500)<150)
  car.step(dt,{...forward,shift:1})
  assert.equal(car.gear,4)
})

test('Delayed secondary opening briefly breaks rear traction even with assist on winter pavement and snow',t=>{
  const forward={manual:true,gas:1,assist:true}
  for(const grip of [1.22,1,.82]){
    const car=road(grip)
    drive(car,120,forward)
    assert.equal(car.secondary,0)
    assert.ok(car.wheelSpin<.2)
    let peak=0,excess=0
    for(let i=0;i<240;i++){
      car.step(dt,forward)
      peak=Math.max(peak,car.wheelSpin)
      excess=Math.max(excess,car.spinSpeed)
      assert.ok(car.wheels.slice(0,2).every(w=>Math.abs(w.slip)<.05))
    }
    assert.equal(car.secondary,1)
    assert.ok(peak>.3&&peak<.65)
    assert.ok(excess>1.2&&excess<3)
    assert.equal(car.gear,1)
    assert.ok(car.wheelSpin<.22)
    t.diagnostic('grip '+grip+', peak rear slip '+peak.toFixed(2)+', excess '+excess.toFixed(2)+' m/s')
    drive(car,90,{manual:true})
    assert.equal(car.secondary,0)
    car.reset()
    drive(car,480,{manual:true,gas:.69})
    assert.equal(car.secondary,0)
  }
})
