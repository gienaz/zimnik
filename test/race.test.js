import test from 'node:test'
import assert from 'node:assert/strict'
import {createNetwork} from '../src/world/network.js'
import {Vehicle} from '../src/physics.js'
import {createSprint,length} from '../src/race.js'

const net=createNetwork(),dt=1/120
function launch(race,id){
  const car=new Vehicle(net.sample)
  const p=race.start(id)
  car.reset(p.x,p.z,p.heading)
  for(let i=0;i<360;i++)race.step(dt,car)
  assert.equal(race.state.time,0)
  assert.equal(race.state.distance,0)
  assert.ok(Math.abs(race.state.player)<1e-6)
  return car
}

test('both 800 m races can be won on the four-speed gearbox',()=>{
  const race=createSprint(net)
  for(const manual of [false,true])for(const id of ['vaz','jetta']){
    const car=launch(race,id),s=race.state,gears=new Set()
    for(let i=0;i<120*50&&!s.result;i++){
      // Aim slightly ahead on the right side of Kirova with full throttle.
      const p=race.track.at(s.player+Math.max(6,car.speed*.56),1.74)
      const dx=p.x-car.x,dz=p.z-car.z
      const lat=dx*Math.cos(car.heading)+dz*Math.sin(car.heading)
      const steer=Math.atan(4.8*lat/(dx*dx+dz*dz))/(.535/(1+(car.speed/6.3)**2)+.01)
      const shift=manual&&car.gear<4&&!car.shifting&&car.rpm>5400?1:0
      car.step(dt,{gas:1,steer,assist:true,manual,shift})
      race.step(dt,car)
      gears.add(car.gear)
    }
    assert.deepEqual([...gears],[1,2,3,4])
    assert.equal(s.result,'win')
    assert.ok(s.player>=length&&s.distance<length)
  }
})

test('the Jetta finishes first in a comparison of unopposed runs',()=>{
  const race=createSprint(net)
  const times=['vaz','jetta'].map(id=>{
    const car=launch(race,id)
    for(let i=0;i<120*60&&!race.state.result;i++)race.step(dt,car)
    assert.equal(race.state.result,'lose')
    const time=race.state.time
    race.step(dt,car)
    assert.equal(race.state.time,time)
    return time
  })
  assert.ok(times[1]<times[0])
})

test('leaving the road cancels the run, a retry restores the grid',()=>{
  const race=createSprint(net),car=launch(race,'vaz')
  Object.assign(car,race.track.at(20,10))
  for(let i=0;i<120;i++)race.step(dt,car)
  assert.equal(race.state.result,'off')
  race.start('jetta')
  assert.equal(race.state.id,'jetta')
  assert.equal(race.state.result,null)
  assert.equal(race.state.time,-3)
  race.stop()
  race.step(dt,car)
  assert.equal(race.state,null)
})

