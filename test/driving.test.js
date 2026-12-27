import test from 'node:test'
import assert from 'node:assert/strict'
import { setup, Vehicle } from '../src/physics.js'
import { createRoad } from '../src/world.js'

const hz = 120
const dt = 1/hz
const degrees = 180/Math.PI
const gas = { gas: 1 }
const brake = { brake: 1 }

function run(car, seconds, input, observe) {
  for (let tick = 0; tick < Math.round(seconds*hz); tick++) {
    car.step(dt, input)
    observe?.(car)
  }
}

function accelerate(car, kmh) {
  for (let i = 0; i < hz*30 && car.speed*3.6 < kmh; i++) car.step(dt, gas)
  assert.ok(Math.abs(car.speed*3.6-kmh) < 0.2, 'did not reach target speed')
}

test('Izh 27151-01 four-speed gearbox and level-road performance', t => {
  // Factory targets: https://izh-auto.ru/About/hist_27151.jsp
  function measure(surface) {
    const car = new Vehicle(() => ({height: 0, surface}))
    const shifts = []
    let sprint, top = 0, ticks = 0
    run(car, 100, gas, () => {
      ticks++
      if (car.gear !== shifts.at(-1)) shifts.push(car.gear)
      top = Math.max(top, car.speed*3.6)
      if (top >= 100 && sprint == null) sprint = ticks*dt
    })
    assert.deepEqual(shifts,[1,2,3,4])
    t.diagnostic(`${surface}: 0–100 km/h in ${sprint.toFixed(2)} s, peak ${top.toFixed(2)} km/h over 100 s`)
    return {sprint,top}
  }
  const dry = measure('asphalt')
  const snow = measure('snow')
  assert.ok(Math.abs(dry.sprint-19) < 1 && Math.abs(dry.top-125) < 2)
  assert.ok(snow.sprint > dry.sprint && snow.top < dry.top)
})

test('six percent grades hold the pickup at rest and affect acceleration in both directions', () => {
  function grade(slope) {
    const norm = Math.hypot(1,slope)
    const car = new Vehicle((x,z) => ({
      height: -z*slope, surface: 'snow', normal: {x:0, y:1/norm, z:slope/norm}
    }))
    run(car, 3)
    assert.equal(car.speed, 0)
    assert.equal(car.z, 0)
    run(car, 2, gas)
    const forward = car.speed
    assert.ok(forward > 0)
    car.reset()
    run(car, 2, brake)
    assert.ok(car.speed < 0)
    return {forward, reverse: -car.speed}
  }
  const hill = grade(0.06), descent = grade(-0.06)
  assert.ok(hill.forward < descent.forward && hill.reverse > descent.reverse)
})

test('hill hold, assisted launch and coast on the test circuit', t => {
  const road = createRoad()
  const car = new Vehicle(road.sample)
  run(car, 10)
  assert.equal(car.speed, 0)
  assert.equal(car.rpm, setup.engine.idle)
  assert.equal(Math.hypot(car.x,car.z), 0)
  run(car, 3.4, {...gas,assist:true})
  run(car, 0.6)
  const speed = car.speed*3.6
  const distance = road.nearest(car.x, car.z).s
  t.diagnostic(`At 4 s with 3.4 s throttle: ${speed.toFixed(2)} km/h, ${distance.toFixed(2)} m, gear ${car.gear}`)
  // Uphill start on packed snow with an empty pickup bed.
  assert.ok(Math.abs(speed-25) < 3 && Math.abs(distance-16) < 2)
  assert.equal(car.gear, 1)
  run(car, 1)
  assert.ok(car.speed*3.6 < speed)
  for (const s of [124, 310, 460, 695]) {
    const { x, z, heading } = road.at(s)
    car.reset(x,z,heading)
    run(car, 1)
    assert.deepEqual([car.x,car.z,car.heading,car.speed], [x,z,heading,0])
  }
})

test('braking with S, automatic reverse after a complete stop, return to forward with W', t => {
  function stop(surface) {
    const car = new Vehicle(() => ({height: 0, surface}))
    accelerate(car, 60)
    const start = car.z
    for (let tick=0; tick < hz*12 && car.speed > 0; tick++) {
      car.step(dt, brake)
      assert.ok(car.gear > 0)
    }
    assert.equal(car.speed, 0)
    const distance = start - car.z
    t.diagnostic(`60 to 0 km/h on ${surface}: ${distance.toFixed(2)} m`)
    run(car, setup.engine.reverseDelay-0.05, brake)
    assert.equal(car.speed, 0)
    run(car, 0.5, brake)
    assert.equal(car.gear, -1)
    assert.ok(car.speed < 0)
    run(car, 1, gas)
    assert.ok(car.gear === 1 && car.speed > 0)
    return distance
  }
  const snow = stop('snow'), ice = stop('ice')
  assert.ok(snow > 15 && snow < 45 && ice > 1.8*snow)
})

test('handbrake increases slip, assisted countersteering recovers, continued turn spins out', t => {
  function corner(handbrake, correct) {
    const car = new Vehicle()
    accelerate(car, 50)
    let peak = 0
    const record = () => { peak = Math.max(peak, Math.abs(car.slip)*degrees) }
    run(car, 0.72, {steer: 1, assist: true}, record)
    run(car, 0.3, {steer: 1, handbrake, assist: true}, record)
    if (handbrake) {
      assert.ok(car.wheels.slice(2).every(w => w.omega === 0))
      assert.ok(car.wheels.slice(0,2).every(w => w.omega > 0))
    }
    run(car, 0.45, {steer: correct ? -1 : 1, gas: 1, assist: true}, record)
    run(car, 2, {steer: correct ? 0 : 1, gas: 1, assist: true}, record)
    t.diagnostic(`Handbrake ${handbrake}, countersteer ${correct}: peak ${peak.toFixed(2)}°, end ${(degrees*car.slip).toFixed(2)}°`)
    if (correct) {
      assert.ok(Math.abs(car.slip*degrees) < 2 && Math.abs(car.yawRate) < 0.1)
      assert.ok(car.speed > 10)
    } else assert.ok(car.u < 0, 'car should be moving backwards after a spin')
    return peak
  }
  const normal = corner(false,true), drift = corner(true,true), spin = corner(true,false)
  assert.ok(drift > normal + 8 && drift < 40)
  assert.ok(spin > 60)
})

test('a brief keyboard tap corrects course at speed, assist can be disabled', () => {
  function tap(assist) {
    const car = new Vehicle()
    accelerate(car, 70)
    run(car, 0.15, {steer: -1, assist})
    run(car, 0.85, {assist})
    assert.ok(car.x < 0 && car.heading < 0)
    return Math.abs(car.heading)*degrees
  }
  const assisted = tap(true)
  assert.ok(assisted > 0.2 && assisted < 3)
  assert.ok(tap(false) > assisted)
})

test('split traction pulls the car toward loose snow', () => {
  let split = false
  const car = new Vehicle(x => ({height: 0, surface: x > 0 && split ? 'deep' : 'snow'}))
  accelerate(car, 50)
  split = true
  run(car, 0.5)
  assert.equal(car.snapshot().surfaces, 'snow/deep/snow/deep')
  assert.ok(car.heading > 0.005 && car.speed*3.6 < 49)
})

test('collision reflects incoming velocity without injecting energy', () => {
  const car = new Vehicle()
  accelerate(car, 50)
  const before = car.speed
  car.impact(0,1)
  assert.ok(car.speed < 0 && Math.abs(car.speed) < before)
  const after = car.snapshot()
  car.impact(0,1)
  assert.deepEqual(car.snapshot(), after)
})

test('same controls over 120 Hz physics ticks at 30, 60 and 120 Hz presentation', t => {
  function simulate(fps) {
    const car = new Vehicle()
    let tick = 0
    for (let frame=0; frame < 8*fps; frame++) {
      for (let i=0; i<hz/fps; i++, tick++) {
        car.step(dt, {
          gas: tick<535 || tick>=650 ? 1 : 0,
          handbrake: tick>=615 && tick<650,
          steer: tick<535 ? 0 : tick<650 ? 1 : tick<700 ? -1 : 0,
        })
      }
    }
    const {x,z,speed,heading} = car.snapshot()
    t.diagnostic(`${fps} FPS: x ${x.toFixed(3)}, z ${z.toFixed(3)}, ${(speed*3.6).toFixed(2)} km/h, yaw ${(heading*degrees).toFixed(2)}°`)
    return car.snapshot()
  }
  const first = simulate(30)
  assert.deepEqual(first, simulate(60))
  assert.deepEqual(first, simulate(120))
})

test('a simulated keyboard driver with aids can complete the test circuit at 50 km/h', t => {
  // This driver exists only in the tests. The car receives ordinary W/A/D presses
  // every 100 ms, never a heading, target position, or access to the centreline.
  const road = createRoad()
  const car = new Vehicle(road.sample)
  let last = 0, maxOffset = 0, throttle = 1
  for (let i=0; i<1500; i++) {
    const p = road.nearest(car.x, car.z)
    maxOffset = Math.max(maxOffset, p.dist)
    assert.ok(p.dist < 4, `left the road at ${p.s.toFixed(1)} m`)
    if (last > road.length-5 && p.s < 5) {
      t.diagnostic(`${road.length.toFixed(1)} m in ${i/10} s, maximum offset ${maxOffset.toFixed(2)} m`)
      return
    }
    const ahead = road.at(p.s + 6 + 0.65*car.speed)
    const angle = Math.atan2(ahead.x-car.x, car.z-ahead.z) - car.heading
    const error = Math.atan2(Math.sin(angle),Math.cos(angle))
    const correction = 4.1*error - 0.54*car.yawRate
    if (car.speed*3.6 < 48) throttle = 1
    if (car.speed*3.6 > 52) throttle = 0
    run(car, 0.1, {gas: throttle, assist: true, steer: Math.abs(correction) < 0.093 ? 0 : Math.sign(correction)})
    last = p.s
  }
  assert.fail('failed to complete the loop in 150 s')
})
