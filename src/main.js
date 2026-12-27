import {sprintUI} from './sprint.js'
import * as T from 'three'
import {Vehicle} from './physics.js'
import {createCityMap} from './cityMap.js'
import {createWorld} from './world.js'
import {createCabin} from './cabin.js'
import {createWeather} from './weather.js'
import {createMirrors} from './mirrors.js'
import {MotorSound} from './audio.js'
import {controls} from './controls.js'
import {handset} from './handset.js'
import {keyFrame,startCapture} from './demo.js'
import {applyChanges} from './world/changes.js'
import {editor} from './world/editor.js'

const $=id=>document.getElementById(id)
const step=1/120
const degrees=180/Math.PI
const analog=['x','y','z','heading','speed','rpm','steer','wheelAngle','secondary','yawRate','slip','ax','ay','pitch','roll']
const names={snow:'снег',deep:'обочина',ice:'лёд'}
function initialize(){
  const canvas=$('road')
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.info.autoReset=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,16/9,.034,180)
  applyChanges()
  const world=createWorld(scene,renderer)
  const options=new URLSearchParams(location.search)
  if(options.has('edit'))return editor(scene,camera,renderer,world,options)
  const vehicle=new Vehicle(world.sample)
  const start={...world.home}
  // A direct link to the surveyed junction. Keep the normal start and
  // race grid unchanged when opening a shared street view.
  if(options.get('start')==='romanova'){
    const approach=world.nearest(38,512)
    Object.assign(start,approach,{
      x:approach.x+1.65*Math.cos(approach.heading),
      z:approach.z+1.65*Math.sin(approach.heading)
    })
  }
  if(options.get('start')==='five'){
    const approach=world.nearest(555,510)
    const heading=approach.heading+Math.PI
    Object.assign(start,{heading,x:approach.x+1.65*Math.cos(heading),z:approach.z+1.65*Math.sin(heading)})
  }
  if(options.get('start')==='parking'){
    const p=world.nearest(575,470)
    Object.assign(start,{x:p.x+1.6*Math.cos(p.heading),z:p.z+1.6*Math.sin(p.heading),heading:p.heading})
  }
  if(DEV){
    const spot=new URLSearchParams(location.search).get('spot')
    if(spot){
      const [x,z]=spot.split(',').map(Number)
      if(Number.isFinite(x+z))Object.assign(start,world.nearest(x,z))
    }
  }
  vehicle.reset(start.x,start.z,start.heading)
  const mirrors=createMirrors()
  const cabin=createCabin(scene,camera,mirrors,world)
  const weather=createWeather(scene)
  const motor=new MotorSound()
  let current=vehicle.snapshot(), prev=current, accum=0, total=0, force=true
  let last=0, frames=0, lastCheck=0, fps=0, lastHit=0
  let capture=null,ticks=0, drive=null
  function resize(){
    const recording=DEV && location.search==='?record'
    camera.aspect=recording?16/9:innerWidth/innerHeight
    camera.fov=degrees*2*Math.atan(Math.min(.88,Math.max(.48,1/camera.aspect)))
    camera.updateProjectionMatrix()
    const touch=document.body.classList.contains('touch')
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio,(touch?1280:2160)/Math.max(innerWidth,innerHeight))*Number($('quality').value))
    renderer.setSize(recording?1280:innerWidth,recording?720:innerHeight,false)
    force=true
  }
  function reset(home,x=vehicle.x,z=vehicle.z){
    race.stop()
    relocate(home?start:world.nearest(x,z),home)
  }
  function relocate(p,clear=true){
    if(clear)total=0
    vehicle.reset(p.x,p.z,p.heading)
    current=prev=vehicle.snapshot()
    force=true
    accum=0
  }
  const startDemo=DEV?function(){
    if(capture) return
    reset(true)
    ticks=0
    input.hide(true)
    input.view.time=0
    drive=true
    capture=startCapture(canvas,motor,ok=>{
      input.hide(false)
      input.notify(ok?'Запись сохранена':'Не удалось сохранить запись')
      capture=null
    })
  }:null
  const input=controls(canvas,motor,{reset,resize,startDemo})
  input.phone=handset(renderer)
  const race=sprintUI(scene,world,input,motor,relocate)
  const params=new URLSearchParams(location.search)
  if(['vaz','jetta'].includes(params.get('race')))race.start(params.get('race'))
  const updateMap=createCityMap(world.city,input,(x,z)=>reset(false,x,z))
  function physics(command){
    prev=current
    if(race.state){
      if(race.state.result)return
      if(race.state.time<0){race.step(step,vehicle);return}
    }
    vehicle.step(step,command)
    race.step(step,vehicle)
    for(const d of [1.22,-1.22,0]){
      const x=vehicle.x+Math.sin(vehicle.heading)*d,z=vehicle.z-Math.cos(vehicle.heading)*d
      const hit=world.collide(x,z,.94)
      if(!hit)continue
      vehicle.x+=hit.nx*hit.depth
      vehicle.z+=hit.nz*hit.depth
      const speed=vehicle.speed
      vehicle.impact(hit.nx,hit.nz)
      if(input.view.time-lastHit>.33 && Math.abs(vehicle.speed-speed)>1.5){
        lastHit=input.view.time
        motor.hit(Math.min(1,Math.abs(speed)*.08),128,.34)
      }
    }
    current=vehicle.snapshot()
    total+=Math.abs(current.speed)*step
  }
  const lamps=world.lamps
  function render(dt){
    renderer.info.reset()
    const s={...current}
    for(const k of analog) s[k]=prev[k]+(current[k]-prev[k])*accum/step
    const view=input.view
    view.stereo=input.stereo(input.paused?0:performance.now())
    view.distance=total
    const fov=view.mode===3
      ? degrees*2*Math.atan(Math.min(1.15,Math.max(.415,.82/camera.aspect)))
      : degrees*2*Math.atan(Math.min(.94,Math.max(.48,1/camera.aspect))*.999)
    if(fov!==camera.fov){ camera.fov=fov; camera.updateProjectionMatrix() }
    const dist2=p=>(p.x-s.x)**2+(p.z-s.z)**2
    world.update(s,dt,view.time)
    view.light=lamps.length?Math.min(1,76/(42+dist2(lamps[0]))):0
    view.lamps=lamps
    race.render(view,dt)
    cabin.update(s,dt,view)
    weather.update(s,view,lamps,canvas.width,dt,cabin.root)
    motor.update(s,race.state)
    if(view.mode!==3) mirrors.render(renderer,scene,cabin,weather,s,view.time,force)
    renderer.render(scene,camera)
    input.phone.draw()
    force=false
    return s
  }
  function hud(s,now){
    updateMap(s,world.street(s.x,s.z))
    frames++
    if(now-lastCheck>=500){
      fps=frames*1000/(now-lastCheck)
      lastCheck=now;frames=0
    }
    const speed=Math.round(Math.abs(s.speed)*3.6)
    const gear=s.gear===-1?'R':s.gear===0?'N':String(s.gear)
    if(!input.hidden){
      $('speed').textContent=speed
      $('gear').textContent=gear
      $('park').hidden=!s.handbrake
      $('distance').textContent=(total/1000).toFixed(2).replace('.',',')+' КМ'
      $('hints').classList.toggle('fade',total>9)
    }
    if(input.debug){
      const a=k=>(s[k]*degrees).toFixed(1)
      $('debug').textContent=[
        Math.round(fps)+' FPS   '+(1000/(fps||1)).toFixed(1)+' мс   '+canvas.width+'×'+canvas.height,
        speed+' км/ч    '+Math.round(s.rpm)+' об/мин    '+gear,
        'Руль '+a('wheelAngle')+'°   Колёса '+a('steer')+'°   Курс '+a('heading')+'°',
        ...(cabin.gauges?[
          'Сеть '+cabin.gauges.voltage.toFixed(1)+' В   '+cabin.gauges.current.toFixed(1)+' А   Бензин '+cabin.gauges.fuel.toFixed(1)+' л',
          'Вода '+Math.round(cabin.gauges.water)+' °C   Масло '+cabin.gauges.oil.toFixed(1)+' кгс/см²'
        ]:[]),
        'Вторая камера '+Math.round(s.secondary*100)+'%   Букс '+Math.round(s.wheelSpin*100)+'%',
        'Скольжение '+a('slip')+'°    Вращение '+a('yawRate')+'°/с',
        'Ручник '+(s.handbrake?'вкл':'выкл')+'   Помощь '+($('assist').checked?'вкл':'выкл'),
        s.surfaces.split('/').map(k=>names[k]).join(' / '),
        renderer.info.render.calls+' вызовов    '+Math.round(renderer.info.render.triangles/1000)+' тыс. треугольников'
      ].join('\n')
    }
  }
  let lastPhoneFrame=0
  function frame(now){
    const ms=last?now-last:0
    const dt=Math.min(.1,ms*.001)
    last=now
    if(!input.paused){
      input.update(dt)
      accum+=dt
      const command=input.read()
      while(accum+1e-10>=step){
        command.shift=input.takeShift()
        physics(DEV&&drive?keyFrame(ticks++*step):command)
        accum-=step
      }
      const s=render(dt)
      hud(s,now)
      if(DEV&&drive){
        capture(ticks*step,s,ms)
        if(ticks*step>=16){drive=null;input.pause(true)}
      }
    }else if(force||(!$('atlas').hidden&&(input.phone.moving||now-lastPhoneFrame>54))){
      lastPhoneFrame=now
      render(0)
    }
    requestAnimationFrame(frame)
  }
  window.addEventListener('resize',resize)
  resize()
  // Render a precise physical tick for repeatable visual comparisons in dev builds.
  const still=DEV && new URLSearchParams(location.search).get('still')
  if(DEV&&still){
    const end=Math.min(55,Math.max(0,Number(still)||0))*120
    for(let i=0;i<end;i++){
      physics(race.state?{gas:1,assist:true}:keyFrame(i*step))
      input.update(step)
      if(i%4===0) cabin.update(current,step*4,input.view)
    }
    prev=current
    input.view.yaw=Number(new URLSearchParams(location.search).get('look'))||0
    render(0)
    $('status').hidden=true
    input.hide(!location.search.includes('touch'))
    hud(current,performance.now())
    if(params.has("pick"))race.open()
    const refresh=()=>{input.view.yaw=Number(params.get("look"))||0;render(0);requestAnimationFrame(refresh)}
    requestAnimationFrame(refresh)
    return
  }
  render(0)
  $('status').hidden=true
  input.hide(true)
  if(DEV && location.search==='?record'){
    motor.start()
    setTimeout(startDemo,700)
    const hold=new Image()
    hold.src='/hold'
    document.body.appendChild(hold)
    hold.hidden=true
  }
  requestAnimationFrame(frame)
}
try { initialize() } catch(error){
  console.error(error)
  $('status').textContent='Не удалось запустить игру. '+error.message
}
