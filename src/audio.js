// A four-stroke UZAM-412E fires four times per two revolutions (1-3-4-2).
// Harmonics 4, 8, ... follow the combustion pulses. Weaker neighbours add
// cylinder imbalance and the second-order vibration of the inline four.
export class MotorSound {
  volume=.65
  muted=false
  paused=false
  start(){
    if (!window.AudioContext) return
    if(this.ctx){
      if(this.ctx.state==='suspended') this.ctx.resume()
      return
    }
    const c=this.ctx=new AudioContext()
    const out=this.master=c.createGain()
    out.gain.value=0
    const limit=c.createDynamicsCompressor()
    limit.threshold.value=-12
    limit.ratio.value=4
    limit.attack.value=.003
    limit.release.value=.12
    out.connect(limit).connect(c.destination)
    this.bus=limit
    const layer=(src,type,hz,q)=>{
      const filter=c.createBiquadFilter()
      filter.type=type
      filter.frequency.value=hz
      filter.Q.value=q
      const amp=c.createGain()
      amp.gain.value=0
      src.connect(filter).connect(amp).connect(out)
      return {src,filter:filter.frequency,gain:amp.gain}
    }
    const engine=(harmonics,type,hz,q)=>{
      const osc=c.createOscillator()
      const re=new Float32Array(80),im=new Float32Array(80)
      for(let i=1;i<80;i++){
        const level=(harmonics[i]??(Math.sin(i*73)*.11))*Math.exp(-i/32)
        re[i]=Math.cos(i*i*.21)*level
        im[i]=Math.sin(i*i*.21)*level
      }
      osc.setPeriodicWave(c.createPeriodicWave(re,im))
      const voice=layer(osc,type,hz,q)
      osc.frequency.value=7
      osc.start()
      return voice
    }
    this.rival=engine({2:.38,4:1,6:.38,8:.74,12:.51,16:.24},'lowpass',700,.74)
    this.block=engine({2:.29,3:.10,4:1,5:.13,8:.62,12:.48,16:.28,20:.24,24:.2,28:.19},'lowpass',360,.68)
    this.pipe=engine({2:.5,3:.20,4:1,5:.14,6:.23,8:.87,12:.56,16:.38,20:.35,24:.23,28:.19,32:.17},'bandpass',160,.9)
    const samples=this.noise=c.createBuffer(1,c.sampleRate*4,c.sampleRate)
    const data=samples.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=2*Math.random()-1
    const noise=(hz,q)=>{
      const src=c.createBufferSource()
      src.buffer=samples
      src.loop=true
      const voice=layer(src,'bandpass',hz,q)
      src.start(0,Math.random()*3)
      return voice
    }
    this.air=noise(420,.6)
    this.snow=noise(1800,.7)
    this.rattle=noise(1080,3.2)
    this.skid=noise(730,1.9)
    this.intake=noise(360,1.5)
    this.gain()
  }
  gain(){
    if(this.ctx) this.master.gain.setTargetAtTime(this.muted||this.paused?0:this.volume,this.ctx.currentTime,.035)
  }
  recording(){
    if(!this.ctx) return []
    if(!this.tap){
      this.tap=this.ctx.createMediaStreamDestination()
      this.bus.connect(this.tap)
    }
    return this.tap.stream.getAudioTracks()
  }
  hit(strength=.14,hz=115,duration=.12){
    if(!this.ctx) return
    const c=this.ctx, t=c.currentTime, src=c.createBufferSource()
    src.buffer=this.noise
    const f=c.createBiquadFilter()
    f.type='lowpass'
    f.Q.value=5
    f.frequency.setValueAtTime(hz*2,t)
    f.frequency.exponentialRampToValueAtTime(hz*.65,t+duration)
    const g=c.createGain()
    g.gain.setValueAtTime(strength,t)
    g.gain.exponentialRampToValueAtTime(.001,t+duration)
    src.connect(f).connect(g).connect(this.master)
    src.start(t,Math.random())
    src.stop(t+duration)
  }
  update(s,race){
    if(!this.ctx) return
    const t=this.ctx.currentTime
    if(t-this.last<.012) return
    this.last=t
    const ramp=(p,v,tau=.04)=>p.setTargetAtTime(v,t,tau)
    if(race){
      const gap=Math.abs(race.distance-race.player)
      const rpm=950+race.speed*[0,362,214,143,107][race.gear]
      ramp(this.rival.src.frequency,rpm/120)
      ramp(this.rival.filter,(race.id==='vaz'?710:490)+rpm*.08)
      ramp(this.rival.gain,(race.shift>.01?.07:.21)/(1+gap*.135))
    }else ramp(this.rival.gain,0)
    const speed=Math.abs(s.speed), load=s.throttle*(.18+.82*(s.clutch??1))
    const idle=Math.max(0,1-(s.rpm-820)/650)
    const freq=s.rpm/120*(1+Math.sin(t*21)*.003+Math.sin(t*9.7)*.004+idle*Math.sin(t*3.1)*.012)
    const rough=s.surfaces.includes('deep'), ice=s.surface==='ice'
    const roll=Math.min(1,speed/22)
    const slip=Math.min(1,Math.abs(s.lateralSpeed)*.28+s.wheelSpin*.64)
    if(s.gear!==this.gear && this.gear) this.hit(.22)
    if(s.handbrake!==this.park && this.park!=null) this.hit(.19,580,.055)
    this.gear=s.gear
    this.park=s.handbrake
    ramp(this.block.src.frequency,freq,.024)
    ramp(this.pipe.src.frequency,freq,.027)
    ramp(this.block.filter,160+freq*6+load*380)
    ramp(this.block.gain,.13+.07*load)
    ramp(this.pipe.filter,96+freq*2.55+95*load)
    ramp(this.pipe.gain,.12+.31*load)
    const secondary=s.secondary||0
    ramp(this.intake.filter,240+freq*(10+secondary*5))
    ramp(this.intake.gain,.035+(.16+.22*secondary)*load)
    ramp(this.air.gain,.42*roll**1.6)
    ramp(this.air.filter,210+roll*230)
    const texture=s.roadNoise??1, jolt=s.jolt??0
    if(jolt>.035 && jolt>(this.jolt??0) && t-(this.lastBump??-1)>.064){
      this.hit(.15+.78*jolt,92+42*jolt,.095)
      this.lastBump=t
    }
    this.jolt=jolt
    ramp(this.rattle.gain,jolt*jolt*(.21+.16*Math.sin(t*168)),.009)
    ramp(this.snow.filter,rough?780:ice?2450:1400/texture)
    ramp(this.snow.gain,(rough?.52:ice?.065:.135)*texture*Math.min(1,speed/12)*(1+.06*Math.sin(t*35)))
    ramp(this.skid.gain,slip*(ice?.19:.4)*Math.min(1,speed/3))
    ramp(this.skid.filter,510+slip*180+speed*10+Math.sin(t*18)*36)
  }
}
