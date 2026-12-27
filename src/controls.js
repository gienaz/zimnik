import {orbitInput} from './orbit.js'
import {touchControls} from './touch.js'
const $=id=>document.getElementById(id)
const limit=(v,k)=>Math.min(k,Math.max(-k,v))
export function controls(canvas,motor,{reset,resize,startDemo}){
  const keys=new Set()
  const state={paused:false,active:false,hidden:false,debug:false,view:{yaw:0,pitch:0,motion:true,light:0,wiper:0,time:0}}
  let yaw=0,pitch=0,wipe=2,toastTimer
  const notify=text=>{
    if(state.hidden) return
    $('toast').textContent=text
    $('toast').hidden=false
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>$('toast').hidden=true,1500)
  }
  const start=()=>{
    state.active=true
    motor.start()
  }
  const pads=touchControls(start)
  const selector=$('transmission')
  let shift=0
  try{if(localStorage.getItem('zimnik.transmission')==='manual')selector.value='manual'}catch{}
  function changeMode(){
    shift=0
    state.manual=selector.value==='manual'
    document.body.classList.toggle('manual',state.manual)
    $('shifter').hidden=$('gearHelp').hidden=!state.manual
    try{localStorage.setItem('zimnik.transmission',selector.value)}catch{}
  }
  selector.onchange=changeMode
  changeMode()
  function selectGear(delta){
    if(!state.paused&&state.manual)shift=delta
  }
  for(const [id,delta] of [['shiftDown',-1],['shiftUp',1]]){
    const b=$(id)
    b.onpointerdown=e=>{e.preventDefault();start();selectGear(delta)}
    b.onclick=e=>{if(!e.detail)selectGear(delta)}
  }
  const orbit=orbitInput(),pointers=new Map()
  function camera(mode){
    const v=state.view
    if(mode)state.closePhone?.()
    pointers.clear()
    v.mode=mode===3?3:0
    v.inspect=v.mode===3 // exterior material pass only
    v.orbit=orbit.pose
    orbit.reset()
    v.yaw=v.pitch=yaw=pitch=0
    document.body.classList.toggle('outside',v.mode===3)
  }
  camera(Number(new URLSearchParams(location.search).get('view')))
  const hide=value=>{
    state.hidden=value
    $('showHud').checked=!value
    $('hud').classList.toggle('quiet',value)
    $('hud').hidden=state.paused
    $('toast').hidden=true
  }
  $('showHud').onchange=e=>hide(!e.target.checked)
  const pause=value=>{
    if(value)state.closePhone?.()
    keys.clear()
    shift=0
    pointers.clear()
    pads.clear()
    state.paused=motor.paused=value
    motor.gain()
    $('menu').hidden=!value||$('raceBox').open
    $('hud').hidden=value
    if(!value) document.activeElement.blur()
  }
  const sound=()=>{
    motor.muted=!motor.muted
    $('waves').setAttribute('d',motor.muted?'M16 9l6 6m-6 0 6-6':'M15.5 8.5q3 3.5 0 7 M18 5q6 7 0 14')
    motor.gain()
  }
  const full=async()=>{
    try {
      if(document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch { notify(pads.enabled?'Полный экран недоступен':'Во весь экран — F11') }
  }
  let signal=0,signalTime=0
  function toggleSignal(direction){
    signal=signal===direction?0:direction
    signalTime=0
  }
  const actions={
    BracketLeft:()=>toggleSignal(-1),BracketRight:()=>toggleSignal(1),
    KeyV:()=>{
      camera(state.view.mode===3?0:3)
      notify(state.view.mode===3?'От третьего лица':'За рулём')
    },
    Home:()=>orbit.reset(),
    KeyH:()=>hide(!state.hidden),KeyN:sound,KeyL:full,
    KeyE:()=>state.manual?selectGear(1):actions.KeyB(),
    KeyB:()=>{if(wipe>1){wipe=0;motor.hit(.12,390,.38)}},
    KeyQ:()=>selectGear(-1),KeyZ:()=>selectGear(-1),KeyX:()=>selectGear(1),
    KeyT:()=>{selector.value=state.manual?'auto':'manual';changeMode();notify(state.manual?'Ручная · Q ниже, E выше':'Автопереключение')},
    KeyR:e=>{reset(e.shiftKey);notify(e.shiftKey?'На старте':'На дороге')},
    F3:()=>{state.debug=!state.debug;$('debug').hidden=!state.debug},
    KeyP:()=>pause(true)
  }
  actions.KeyC=actions.KeyV
  if(DEV) actions.F9=()=>startDemo()
  const drive=['KeyW','KeyS','KeyA','KeyD','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey) return
    if($('raceBox').open)return
    const mapOpen=!$('atlas').hidden
    if(mapOpen&&e.code!=='Escape'&&e.target instanceof Element&&e.target.closest('#atlas')){
      if(e.target.matches('input:not([type=range]),textarea,select,[contenteditable=true]')||e.isComposing)return
      if(e.target.matches('input[type=range]')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.code))return
      if(e.code==='Space'&&e.target.closest('button,a'))return
    }
    if(e.code==='KeyM'||(mapOpen&&e.code==='Escape')){
      e.preventDefault()
      if(!e.repeat){start();state.toggleMap?.()}
      return
    }
    if(e.code==='KeyG'){
      e.preventDefault()
      if(!e.repeat){start();state.openSprint?.()}
      return
    }
    if(e.code==='Escape'){
      if(!e.repeat){start();pause(!state.paused)}
      return
    }
    if(state.paused || (!drive.includes(e.code)&&!actions[e.code])) return
    e.preventDefault()
    if(e.repeat) return
    start()
    if(actions[e.code]) actions[e.code](e)
    else keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  const suspend=()=>{keys.clear();if(state.active) pause(true)}
  // Entering the embedded VK player blurs the parent window too. Avoid
  // latching keys whose keyup the iframe will consume or pausing the drive.
  window.addEventListener('blur',()=>{
    keys.clear()
    setTimeout(()=>{
      if(document.hidden||(!document.hasFocus()&&!document.activeElement?.closest('#atlas iframe')&&!$('files')?.dataset.picking))suspend()
    },0)
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()})
  let tap=null
  canvas.addEventListener('pointerdown',e=>{
    if(state.paused||pointers.size>=(state.view.mode===3?2:1))return
    start()
    const p={x:e.clientX,y:e.clientY,pan:e.button===2||e.shiftKey,time:e.timeStamp,travel:0}
    if(pointers.size){tap=null;p.travel=Infinity;for(const other of pointers.values())other.travel=Infinity}
    pointers.set(e.pointerId,p)
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
  canvas.addEventListener('wheel',e=>{
    if(state.view.mode!==3||state.paused)return
    e.preventDefault()
    orbit.zoom(Math.exp(limit(e.deltaY*(e.deltaMode===1?.045:e.deltaMode===2?.37:.00135),.56)))
  },{passive:false})
  canvas.addEventListener('pointermove',e=>{
    const p=pointers.get(e.pointerId)
    if(!p)return
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    p.travel+=Math.hypot(dx,dy)
    if(state.view.mode===3){
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(pointers.size===2){
        const [a,b]=pointers.values(),q=a===p?b:a
        const span=Math.hypot(p.x-q.x,p.y-q.y),next=Math.hypot(e.clientX-q.x,e.clientY-q.y)
        if(Math.min(span,next)>12)orbit.zoom(span/next)
        orbit.pan(dx/(2*h),dy/(2*h))
      }else if(p.pan)orbit.pan(dx/h,dy/h)
      else orbit.rotate(dx*2*Math.PI/Math.min(w,1.85*h),dy*2.25/h)
    }else{
      const scale=e.pointerType==='touch'?.006:.0036
      yaw=limit(yaw+dx*scale,1.36)
      pitch=limit(pitch-dy*scale,.65)
    }
    p.x=e.clientX;p.y=e.clientY
  })
  function release(e){
    const p=pointers.get(e.pointerId)
    if(!p)return
    pointers.delete(e.pointerId)
    if(state.view.mode===3&&e.type==='pointerup'&&p.travel<7&&e.timeStamp-p.time<270){
      if(tap&&p.time-tap.time<370&&Math.hypot(p.x-tap.x,p.y-tap.y)<30){
        orbit.reset();tap=null
      }else tap=p
    }else tap=null
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release)
  const buttons={sprint:()=>state.openSprint(),racePause:()=>state.openSprint(),pause:()=>pause(true),resume:()=>pause(false),sound,full,reset:()=>{reset(true);pause(false)},
    mapPause:()=>state.toggleMap?.(),mapOpen:()=>state.toggleMap?.(),mini:()=>state.toggleMap?.('nav'),
    camera:actions.KeyV,recover:()=>{pads.clear();actions.KeyR({shiftKey:false})},wipe:actions.KeyB}
  for(const [id,fn] of Object.entries(buttons)) $(id).onclick=()=>{start();fn();$(id).blur()}
  $('volume').oninput=e=>{motor.volume=Number(e.target.value)*.01;if(motor.muted)sound();motor.gain()}
  $('quality').onchange=resize
  const environment=$('environment')
  try{environment.value=localStorage.getItem('zimnik.environment')||'auto'}catch{}
  environment.onchange=()=>{
    try{localStorage.setItem('zimnik.environment',environment.value)}catch{}
    resize()
  }
  const down=(a,b)=>Number(keys.has(a)||keys.has(b))
  return Object.assign(state,{pause,hide,notify,camera,
    takeShift(){const request=shift;shift=0;return request},
    read(){
      return {manual:state.manual,gas:pads.gas||down('KeyW','ArrowUp'),brake:pads.brake||down('KeyS','ArrowDown'),
        steer:pads.steer||down('KeyD','ArrowRight')-down('KeyA','ArrowLeft'),
        handbrake:pads.hand||keys.has('Space'),assist:$('assist').checked}
    },
    update(dt){
      const v=state.view
      if(v.mode===3)orbit.update(dt)
      else if(!pointers.size){yaw*=Math.exp(-7*dt);pitch*=Math.exp(-7*dt)}
      v.yaw=yaw;v.pitch=pitch
      signalTime=(signalTime+dt)%.7
      v.turnSignal=signalTime<.35?signal:0
      v.motion=$('motion').checked
      wipe+=dt*1.08
      v.wiper=wipe>1?0:Math.sin(wipe*Math.PI)**1.42
      v.time+=dt
    }
  })
}
