// Body axes: u forward, v right. Positive yaw turns right, heading 0 looks down -Z.
// Lengths in m, time in s, mass in kg, forces in N, torques in N·m, angles in rad.
// Izh 27151-01, UZAM-412E. Specifications: https://izh-auto.ru/About/hist_27151.jsp
// and the owner's manual pp. 7–10 https://djvu.online/file/0uyEvKvCQkgWX
// Empty bed, 75 kg driver. Weight split, inertia, drag, damping and grip are estimates.
export const setup = {
  mass: 965 + 75, wheelbase: 2.4, frontWeight: 0.58, track: 1.27, cgHeight: 0.55,
  yawInertia: 1450, wheelRadius: 0.303, wheelInertia: 1.15, drag: 0.9,
  engine: {
    idle: 820, redline: 6200, torque: 105.8, finalDrive: 4.22,
    gears: [3.49, 2.04, 1.33, 1], reverseRatio: 3.39,
    efficiency: 0.86, inertia: 0.21, shiftTime: 0.50, reverseDelay: 0.38,
    // Approximate vacuum actuator, not a fixed kick at a particular road speed.
    primary: 0.755, secondaryRpm: 1860, vacuumDelay: 0.42, openingTime: 0.38,
  },
  brakes: { front: 975, rear: 500, parking: 1450 },
  tires: {
    longitudinal: 15, lateral: 12, lowSpeed: 3,
    // peak coefficient, rolling resistance and loose material drag per speed
    asphalt: { mu: 0.87, rolling: 0.013, plough: 0 },
    snow: { mu: 0.61, rolling: 0.020, plough: 0.0002 },
    ice:  { mu: 0.25, rolling: 0.009, plough: 0.0001 },
    deep: { mu: 0.43, rolling: 0.083, plough: 0.009 },
  },
  // Angular frequencies (rad/s), damping ratio and angular compliance per m/s².
  suspension: { bounce: 12, pitch: 11, roll: 10, damping: 0.68, pitchGain: 0.005, rollGain: 0.010 },
  steering: {
    lock: 0.535, halfSpeed: 6.3, turn: 2.7, release: 5.9, reverse: 7.8,
    ratio: 16.12, play: 20*Math.PI/180,
  },
  assist: { countersteer: 0.90, wheelSlip: 0.105, yawDamping: 0.095 },
}

const { abs, min, max, sin, cos, tanh, atan2, sign, hypot } = Math
const clamp = (n, lo, hi) => max(lo, min(hi, n))
const approach = (n, goal, delta) => n + clamp(goal - n, -delta, delta)
const G = 9.81
const flat = () => ({ height: 0, surface: 'snow' })
const wheel = (forward, right, front) => ({
  forward, right, front, omega: 0, height: 0, load: 0, surface: 'snow',
})

export class Vehicle {
  constructor(sample = flat) {
    this.sample = sample
    const { wheelbase: l, track, frontWeight: f } = setup
    this.wheels = [
      wheel(l*(1-f), -track/2, true), wheel(l*(1-f), track/2, true),
      wheel(-l*f, -track/2, false), wheel(-l*f, track/2, false),
    ]
    this.reset()
  }

  reset(x = 0, z = 0, heading = 0) {
    Object.assign(this, {
      x, z, heading, u: 0, v: 0, yawRate: 0, ax: 0, ay: 0, steer: 0, rack: 0,
      rpm: setup.engine.idle, gear: 1, shifting: 0, reverseHold: 0, manual: false,
      wheelAngle: 0, secondary: 0, vacuum: 0, intakeSurge: 0, spinSpeed: 0,
      throttle: 0, braking: 0, handbrake: false, wheelSpin: 0,
      heaveRate: 0, pitchRate: 0, rollRate: 0, pitch: 0, roll: 0, y: 0,
      verticalAccel: 0, jolt: 0, roadNoise: 1,
    })
    for (const w of this.wheels) w.omega = 0
    this.suspension(0)
  }

  get speed() { return (this.u < 0 ? -1 : 1) * hypot(this.u, this.v) }
  get slip() { return atan2(this.v, max(1, abs(this.u))) }
  get clutch() { return this.handbrake || !this.gear ? 0 : clamp(1 - this.shifting/0.16, 0, 1) }

  snapshot() {
    const { x, y, z, heading, speed, rpm, gear, steer, yawRate, slip, ax, ay,
      manual, wheelAngle, secondary, spinSpeed,
      pitch, roll, handbrake, throttle, braking, wheelSpin, surface } = this
    return { x, y, z, heading, speed, rpm, gear, steer, yawRate, slip, ax, ay,
      manual, wheelAngle, secondary, spinSpeed,
      pitch, roll, handbrake, throttle, braking, wheelSpin, surface, clutch: this.clutch,
      verticalAccel:this.verticalAccel,jolt:this.jolt,roadNoise:this.roadNoise,
      lateralSpeed: this.v, surfaces: this.wheels.map(w => w.surface).join('/') }
  }

  impact(nx, nz) {
    const c = cos(this.heading), s = sin(this.heading)
    const a = nx*s - nz*c, b = nx*c + nz*s
    const approachSpeed = -(this.u*a + this.v*b)
    if (approachSpeed <= 0) return
    this.u = (this.u + 1.12*approachSpeed*a)*0.84
    this.v = (this.v + 1.12*approachSpeed*b)*0.84
    this.yawRate *= 0.45
    this.pitchRate -= a*min(0.42, approachSpeed*0.08)
    this.rollRate -= b*min(0.45, approachSpeed*0.08)
    for (const w of this.wheels) w.omega = this.u/setup.wheelRadius
  }

  suspension(dt) {
    const { mass, wheelbase, track, frontWeight, cgHeight, suspension: spring } = setup
    const s = sin(this.heading), c = cos(this.heading)
    this.gravityX = this.gravityY = 0
    this.surface = 'asphalt'
    this.roadNoise=0
    this.jolt*=Math.exp(-23*dt)
    const { bounce: h, pitch: p, roll: r, damping: d, pitchGain, rollGain } = spring
    for (const w of this.wheels) {
      const p = this.sample(this.x + s*w.forward + c*w.right, this.z - c*w.forward + s*w.right)
      w.height = p.height
      w.rolling=p.rolling??1
      this.roadNoise+=w.rolling*.25
      // Solve the short-profile response separately from the slow terrain mode.
      // Relative damper speed matters, including the rebound off the trailing edge.
      const step=p.bump??0
      if(!dt){ w.lift=step; w.liftRate=0; w.bump=step }
      const rising=dt?(step-w.bump)/dt:0
      w.bump=step
      w.compression=step-w.lift
      w.accel=clamp(h*h*w.compression + 2*d*h*(rising-w.liftRate),-G,32)
      w.liftRate+=w.accel*dt
      w.lift+=w.liftRate*dt
      // Keep an envelope for audio frames slower than the 120 Hz contact sampler.
      this.jolt=max(this.jolt,clamp((rising-.08)*.65,0,1))
      w.base=w.height-step
      w.surface = p.surface
      w.traction = p.grip ?? 1
      if (p.surface === 'deep' || this.surface === 'snow' || this.surface === 'asphalt') this.surface = p.surface
      if (p.normal) {
        this.gravityX += G * (s*p.normal.x - c*p.normal.z) * 0.25
        this.gravityY += G * (c*p.normal.x + s*p.normal.z) * 0.25
      }
    }
    const [fl, fr, rl, rr] = this.wheels
    const front = (fl.base + fr.base)/2, rear = (rl.base + rr.base)/2
    const ground = frontWeight*front + (1-frontWeight)*rear
    const slope = (front-rear)/wheelbase
    const camber = (fl.base + rl.base - fr.base - rr.base)/(2*track)
    if (!dt) { this.baseY = ground; this.basePitch = slope; this.baseRoll = camber }
    const vertical=h*h*(ground-this.baseY) - 2*d*h*this.heaveRate
    this.heaveRate += vertical*dt
    this.pitchRate += (p*p*(slope + this.ax*pitchGain - this.basePitch) - 2*d*p*this.pitchRate)*dt
    this.rollRate += (r*r*(camber - this.ay*rollGain - this.baseRoll) - 2*d*r*this.rollRate)*dt
    this.baseY += this.heaveRate*dt
    this.basePitch += this.pitchRate*dt
    this.baseRoll += this.rollRate*dt
    const frontLift=(fl.lift+fr.lift)/2, rearLift=(rl.lift+rr.lift)/2
    this.y=this.baseY+frontWeight*frontLift+(1-frontWeight)*rearLift
    this.pitch=this.basePitch+(frontLift-rearLift)/wheelbase
    this.roll=this.baseRoll+(fl.lift+rl.lift-fr.lift-rr.lift)/(2*track)
    this.verticalAccel=vertical+(frontWeight*(fl.accel+fr.accel)+(1-frontWeight)*(rl.accel+rr.accel))/2
    // Quasi-static weight transfer plus local spring compression from road irregularities.
    for (const w of this.wheels) {
      const share = w.front ? frontWeight : 1-frontWeight
      const longitudinal = (w.front ? -1 : 1)*this.ax*cgHeight/(2*wheelbase)
      const lateral = sign(w.right)*this.ay*share*cgHeight/track
      const bump = w.base - (ground + slope*w.forward - camber*w.right)
      const normal=clamp(G*share/2 + longitudinal + lateral + bump*h*h/4, 0.15, 5.5)
      w.load = mass*normal*(1+w.accel/G)
    }
  }

  controls(dt, input, assist) {
    const { engine: e, steering: k } = setup
    const gas = clamp(input.gas || 0, 0, 1), brake = clamp(input.brake || 0, 0, 1)
    const key = clamp(input.steer || 0, -1, 1)
    const speed = abs(this.speed)
    const shaftRpm = speed*e.finalDrive*30/(Math.PI*setup.wheelRadius)
    this.handbrake = !!input.handbrake
    this.manual = !!input.manual
    if (this.manual) {
      const next = this.gear + sign(input.shift || 0)
      // Neutral is always available. Lock out reverse in motion and unsafe downshifts.
      const forward = next > 0 && next <= e.gears.length && this.u > -0.25 &&
        shaftRpm*e.gears[next-1] < e.redline - 120
      if (next !== this.gear && (next === 0 || next === -1 && speed < 0.25 || forward)) {
        this.gear = next
        this.shifting = next ? e.shiftTime : 0
      }
    } else if (!this.gear) {
      this.gear = this.u < -0.25 ? -1 : 1
      while (this.gear < e.gears.length && shaftRpm*e.gears[this.gear-1] > 4400) this.gear++
      this.shifting = e.shiftTime
    }
    if (!this.manual && this.gear > 0 && speed === 0 && brake && !gas && !this.handbrake) {
      this.reverseHold += dt
      if (this.reverseHold >= e.reverseDelay) this.gear = -1
    } else this.reverseHold = 0
    if (!this.manual && this.gear < 0 && speed === 0 && gas) this.gear = 1
    const swap = !this.manual && this.gear < 0
    this.braking = swap ? gas : brake
    const power = this.braking ? 0 : swap ? brake : gas
    this.throttle = approach(this.throttle, power, dt*(power > this.throttle ? 6 : 10))

    const rate = !key ? k.release : key*this.rack < 0 ? k.reverse : k.turn
    this.rack = approach(this.rack, key, dt*rate)
    const lock = k.lock/(1 + (speed/k.halfSpeed)**2) + 0.01
    const factor = assist*clamp((this.u-3)/4, 0, 1)
    // Stabilisation acts only on the front steering rack. A slide still needs driver input.
    const correction = factor*(setup.assist.countersteer*this.slip - setup.assist.yawDamping*this.yawRate)
    const target = this.rack*(lock + min(0.24, abs(this.slip)*0.68)) + correction
    // A worn steering box. Drive the rim first, then let the sector follow whichever
    // flank of the gap is loaded. Reversing the rim traverses the entire gap.
    const stop = k.lock*k.ratio+k.play
    const rim = clamp(target*k.ratio + k.play*clamp(key/0.2,-1,1), -stop, stop)
    const gap = this.wheelAngle - this.steer*k.ratio
    const sweeping = (rim-this.wheelAngle)*sign(key)>0 && gap*sign(key)<k.play-1e-6
    const rimRate = !key ? 33 : sweeping ? 6.2 : key*this.wheelAngle < 0 ? 26 : max(8, 2.8*lock*k.ratio)
    // Fast countersteering is still possible if the rear axle loses grip.
    this.wheelAngle = approach(this.wheelAngle, rim, dt*min(33, rimRate+82*abs(this.slip)))
    // Unloading the wheel allows the front tires to self-centre within the play.
    const sector = !key ? approach(this.steer,correction,dt*2.4) : this.steer
    const contact = clamp(sector, (this.wheelAngle-k.play)/k.ratio, (this.wheelAngle+k.play)/k.ratio)
    this.steer = clamp(contact,-k.lock,k.lock)
  }

  drivetrain(dt) {
    const { engine: e, wheelRadius } = setup
    const rear = (this.wheels[2].omega + this.wheels[3].omega)/2
    const ratio = e.finalDrive*(this.gear < 0 ? -e.reverseRatio : this.gear ? e.gears[this.gear-1] : 0)
    const coupled = abs(rear*ratio)*30/Math.PI
    const free = e.idle + this.throttle*(!this.gear ? e.redline-e.idle : this.handbrake ? 3200 : 880)
    this.rpm += (min(e.redline, max(free, coupled))-this.rpm)*min(1, dt*12)
    this.shifting = max(0, this.shifting-dt)
    const roadRpm = abs(this.u*ratio)*30/(Math.PI*wheelRadius)
    if (!this.manual && this.gear > 0 && !this.shifting && !this.handbrake) {
      if (roadRpm > 3600 + 1850*this.throttle && this.gear < e.gears.length) {
        this.gear++
        this.shifting = e.shiftTime
      } else if (roadRpm < 1600 + 680*this.throttle && this.gear > 1) {
        this.gear--
        this.shifting = e.shiftTime
      }
    }
    const demand = max(0, (this.throttle-e.primary)/(1-e.primary))
    this.vacuum = approach(this.vacuum, demand, dt/(demand ? e.vacuumDelay : 0.11))
    const opening = this.rpm > e.secondaryRpm && this.vacuum > 0.85*demand ? demand : 0
    const prior = this.secondary
    this.secondary = approach(prior, opening, dt/(opening > prior ? e.openingTime : 0.13))
    // Brief enrichment and more permissive traction assistance as the secondary opens.
    const rush = this.gear === 1 && this.secondary > prior ? this.secondary*demand : 0
    this.intakeSurge = max(rush,this.intakeSurge - dt*2.8)
    if (this.handbrake || this.braking || !this.gear) return 0
    // Automatic clutch operation for the four-speed manual. Peak torque holds
    // from 3000 to 3800 rpm, falling to about 89 N·m (54 kW) at 5800 rpm.
    const curve = 1 - 0.33*(max(0, 3000-this.rpm)/2200)**2 - 0.16*(max(0, this.rpm-3800)/2000)**2
    const revLimit = clamp((e.redline-this.rpm)/400, 0, 1)
    const reverseLimit = this.gear === -1 ? clamp(8-abs(this.u), 0, 1) : 1
    // Energy used to accelerate the engine and flywheel once the clutch bites.
    const inertiaTorque = e.inertia*max(0, this.ax*ratio)/wheelRadius*clamp(coupled/free-1, 0, 1)
    const fill = min(this.throttle,e.primary) + (1-e.primary)*this.secondary
    const torque = clamp(e.torque*curve*(1+0.08*this.intakeSurge)-inertiaTorque, 0, e.torque)
    const drive = fill*torque*revLimit*reverseLimit
    const overrun = (1-this.throttle)*13*clamp(coupled/e.idle - 1, 0, 1)*sign(rear*ratio)
    return (drive - overrun)*ratio*e.efficiency*this.clutch
  }

  step(dt, input = {}) {
    const assist = input.assist === true ? 1 : 0
    this.controls(dt, input, assist)
    this.suspension(dt)
    const { mass, drag, yawInertia, wheelRadius: radius, wheelInertia,
      tires, brakes } = setup
    const torque = this.drivetrain(dt)
    // Automatic hill hold at rest, including the uphill starting point.
    const coasting = !this.throttle || this.handbrake || !this.gear
    if (coasting && this.speed === 0 && !this.yawRate) {
      this.ax *= Math.exp(-12*dt)
      this.ay *= Math.exp(-12*dt)
      this.spinSpeed = this.wheelSpin = 0
      return
    }
    const c = cos(this.steer), s = sin(this.steer)
    let fx = -drag*this.u*abs(this.u), fy = -drag*this.v*abs(this.v), moment = 0
    let spin = 0
    this.spinSpeed = 0
    for (const w of this.wheels) {
      const cs = w.front ? c : 1, sn = w.front ? s : 0
      const u = this.u - this.yawRate*w.right, v = this.v + this.yawRate*w.forward
      const fwd = cs*u + sn*v, side = cs*v - sn*u
      w.cs = cs
      w.sn = sn
      w.fwd = fwd
      w.ground = tires[w.surface] ?? tires.snow
      w.grip = w.load*w.ground.mu*w.traction
      w.inv = 1/max(tires.lowSpeed, abs(fwd))
      w.lateral = -side*w.inv*tires.lateral
      w.brake = !w.front && this.handbrake ? brakes.parking :
        this.braking*(w.front ? brakes.front : brakes.rear)
      w.longitudinalForce = w.lateralForce = 0
    }
    // The wheel is much lighter than the body. Substep it to avoid low-speed chatter.
    const substeps = 6, angularStep = dt/(substeps*wheelInertia)
    for (let i=0; i<substeps; i++) {
      // Open differential. Optional keyboard assistance trims the throttle for both
      // rear wheels when one breaks loose. It cannot bias torque to the grippier side.
      let fastestSlip = 0
      for (const w of this.wheels) {
        w.slip = (radius*w.omega-w.fwd)*w.inv
        if (!w.front) fastestSlip = max(fastestSlip, w.slip*sign(torque))
      }
      const slipTarget = setup.assist.wheelSlip + 0.32*this.intakeSurge
      const helper = 1 - assist*clamp(5*(fastestSlip - slipTarget), 0, 0.94)
      for (const w of this.wheels) {
        const longitudinal = w.slip*tires.longitudinal, lateral = w.lateral
        const combined = Math.sqrt(longitudinal**2 + lateral**2) + 1e-8
        // A single friction budget for lateral and drive forces, with post-peak falloff.
        const force = w.grip*tanh(combined)*(1 - 0.15*clamp((combined-1.65)/4, 0, 1))/combined
        const traction = longitudinal*force
        w.longitudinalForce += traction/substeps
        w.lateralForce += lateral*force/substeps
        const axle = w.front ? 0 : torque*helper/2
        w.omega = approach(w.omega + angularStep*(axle-traction*radius), 0, angularStep*w.brake)
      }
    }
    for (const w of this.wheels) {
      const {cs, sn, fwd, ground, inv, lateralForce} = w
      if (!w.front) {
        spin = max(spin, abs(radius*w.omega-fwd)*inv)
        this.spinSpeed = max(this.spinSpeed, abs(radius*w.omega)-abs(fwd))
      }
      const resistance = (ground.rolling+ground.plough*abs(fwd))*w.rolling/w.traction
      const longitudinalForce = w.longitudinalForce - w.load*resistance*tanh(fwd*2)
      const x = cs*longitudinalForce - sn*lateralForce
      const y = cs*lateralForce + sn*longitudinalForce
      fx += x
      fy += y
      moment += w.forward*y - w.right*x
    }
    this.wheelSpin = min(1, spin)
    const ax = fx/mass + this.gravityX, ay = fy/mass + this.gravityY
    this.ax += (ax-this.ax)*min(1, dt*12)
    this.ay += (ay-this.ay)*min(1, dt*12)
    this.yawRate += moment/yawInertia*dt
    const turn = this.yawRate*dt
    const u = this.u + ax*dt, v = this.v + ay*dt
    const ct = cos(turn), st = sin(turn)
    this.u = ct*u + st*v
    this.v = ct*v - st*u
    if (coasting && hypot(this.u, this.v) < 0.065 && abs(this.yawRate) < 0.04) {
      this.u = this.v = this.yawRate = 0
      for (const w of this.wheels) w.omega = 0
      return
    }
    this.heading += turn
    const ch = cos(this.heading), sh = sin(this.heading)
    this.x += (this.u*sh + this.v*ch)*dt
    this.z += (this.v*sh - this.u*ch)*dt
  }
}
