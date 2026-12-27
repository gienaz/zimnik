import {setup} from '../physics.js'

const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
const follow=(from,to,dt,tau)=>from+(to-from)*(-Math.expm1(-dt/tau))
export const capacity=46

// Coordinates of the principal ticks in the supplied photograph. The marks
// converge towards a pivot hidden behind the lower band of the speedometer.
export const speedTicks=[
  [289,317,317,329],[348,317,365,329],[390,317,401,329],
  [429,317,436,329],[469,317,469,330],[510,317,504,329],
  [550,317,540,329],[587,317,574,329],[648,317,621,329]
]
export function speedNeedle(kph){
  const n=clamp(kph/20,0,8),i=Math.min(7,Math.floor(n)),t=n-i
  const a=speedTicks[i],b=speedTicks[i+1]
  // Extend the printed perspective marks into the recessed indicator slot.
  const x=a[2]+t*(b[2]-a[2])
  const slope=(x-(a[0]+t*(b[0]-a[0])))/12
  return [x+slope*1.55,x+slope*10.4]
}
export const auxiliary=[
  {label:'АМПЕР',center:184,marks:[-20,-10,0,10,20],labels:['−20','','0','','20+']},
  {label:'БЕНЗИН',center:316,marks:[0,.25,.5,.75,1],labels:['0','','0,5','','П']},
  {label:'МАСЛО',center:635,marks:[0,2,4,6],labels:['0','2','4','6']},
  {label:'ВОДА',center:771,marks:[40,80,100,110],labels:['40','80','100','110']}
]
// Nonlinear coolant scale. Position is interpolated between physical stops.
export function tickPosition(marks,value){
  for(let i=1;i<marks.length;i++){
    if(value<=marks[i]){
      const t=clamp((value-marks[i-1])/(marks[i]-marks[i-1]))
      return (i-1+t)/(marks.length-1)
    }
  }
  return 1
}
export function needlePositions(g){
  const values=[g.current,g.level,g.oil,g.water]
  return auxiliary.map(({marks},i)=>tickPosition(marks,values[i]))
}

// A cable drive, light ammeter movement, tank float, pressure capillary and
// thermal gauge respond differently to the same disturbance. Offsets here
// move only the needles. Sender values and warning thresholds stay untouched.
const movements=[
  // natural frequency (Hz), damping ratio, phase, travel limit (km/h or full-scale fraction)
  [6.7,.36, .19,1.55],
  [8.6,.43,1.34,.032],
  [2.4,.52,3.23,.021],
  [5.1,.39,4.74,.026],
  [3.4,.64,2.15,.014]
]
export class PointerSprings {
  constructor(){
    this.offset=new Float64Array(5)
    this.velocity=new Float64Array(5)
    this.drive=0
    this.cable=0
    this.rest=0
    this.long=0
    this.side=0
  }
  step(s,dt){
    if(!(dt>0))return
    const h=1/240,turn=2*Math.PI
    const rpm=Math.max(0,s.rpm??setup.engine.idle)
    const rev=clamp(rpm/setup.engine.redline)
    const speed=Math.abs(s.speed||0)
    const acceleration=clamp((s.ax||0)/5,-1,1)
    const lateral=clamp((s.ay||0)/6,-1,1)
    const strike=clamp((s.verticalAccel||0)/13+(s.jolt||0)*.67,-1,1)
    const amplitude=clamp(rpm/800)*(.22+.36*rev+.14*(s.throttle||0))
    const running=clamp(speed/3)
    // Substep low-frequency vibration of the gauge mounts. Retain the
    // fractional step so 24, 60 and 144 Hz give the same phase at equal time.
    this.rest+=dt
    while(this.rest+1e-10>=h){
      this.rest-=h
      this.drive=(this.drive+h*turn*(2.4+rev*6.6))%turn
      this.cable=(this.cable+h*turn*Math.min(9,.38*speed))%turn
      this.long=follow(this.long,acceleration,h,.145)
      this.side=follow(this.side,lateral,h,.17)
      for(let i=0;i<movements.length;i++){
        const [hz,zeta,phase,limit]=movements[i],w=turn*hz
        const vibration=amplitude*(Math.sin(this.drive+phase)+.26*Math.sin(2*this.drive-phase))
        const shake=strike*Math.cos(phase*.87)*1.3+
          (acceleration-this.long)*Math.sin(phase)+(lateral-this.side)*Math.cos(phase)
        const force=i===0?running*(.35*vibration+.36*Math.sin(this.cable)+shake):vibration+shake
        const x=this.offset[i],v=this.velocity[i]
        const a=w*w*(limit*force-x)-2*zeta*w*v
        const next=x+(v+h*a)*h
        this.offset[i]=clamp(next,-limit,limit)
        this.velocity[i]=next===this.offset[i]?v+h*a:0
      }
    }
  }
}

// In-game sender model for a warmed-up carburetted truck. Response times,
// heat balance and fuel burn are tuned to this simulation, not shop readings.
export class Gauges {
  constructor(){
    this.kph=0
    this.voltage=13.53
    this.current=-1
    this.fuel=27
    this.level=this.fuel/capacity
    this.oil=1.55
    this.water=79
  }
  step(s,dt){
    if(!(dt>0))return
    const {idle,redline}=setup.engine
    const rpm=Math.max(0,s.rpm??idle),throttle=clamp(s.throttle||0)
    const speed=Math.abs(s.speed||0),rev=clamp((rpm-idle)/(redline-idle))
    this.kph=follow(this.kph,Math.min(160,speed*3.6),dt,.092)
    // The left gauge is an ammeter. Charging current depends on the regulated
    // alternator output and the load from the brake and reversing lights.
    const generation=clamp((rpm-idle)/1670)
    const load=(s.braking>.02?2.65:0)+(s.gear<0?2.25:0)
    const target=rpm<350?12.48:13.53+.61*generation+.06*rev-.028*load
    this.voltage=follow(this.voltage,target,dt,.12)
    const amps=10.7*(this.voltage-13.63)-load*(1-generation*.6)
    this.current=follow(this.current,clamp(amps,-20,20),dt,.19)
    // Fuel flow in litres/hour, plus the damped float's response to slosh.
    const flow=rpm<350?0:.91+.97*rev+throttle*(3.1+rev*(s.gear===0?6:17.5))
    this.fuel=Math.max(0,this.fuel-flow*dt/3600)
    const slosh=clamp(.009*(s.ax||0)-.007*(s.ay||0),-.06,.06)
    this.level=follow(this.level,clamp(this.fuel/capacity+slosh),dt,1.65)
    // Full throttle alone is insufficient: sustained high revs heat the block.
    // Cooling gains from airflow persist after the driver lifts.
    const stress=clamp((rev-.805)/.15)*clamp((throttle-.81)/.15)
    const airflow=clamp(speed/30)
    const normal=rpm<350?40:83+5*throttle+3*rev
    const equilibrium=normal+stress*(43-10*airflow)
    this.water=clamp(follow(this.water,equilibrium,dt,
      this.water<equilibrium?54:37-14*airflow),40,110)
    const viscosity=1-.007*(this.water-82)
    const pressure=(1.49+3.76*(1-Math.exp(-rev*4.1)))*viscosity*clamp(rpm/idle)
    this.oil=follow(this.oil,clamp(pressure,0,6),dt,.29)
  }
}

// Six drums, the last counts hundreds of metres. Carry near the end of each
// turn gives 000099 → 000100 without dragging all higher digits constantly.
export function drumReading(metres,index){
  const tenths=Math.max(0,metres)/100
  const gear=10**(5-index),n=Math.floor(tenths/gear)
  const carry=clamp(1-((n+1)*gear-tenths)/.078)
  return n%10+carry
}
