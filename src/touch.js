export function touchControls(start){
  const enabled=new URLSearchParams(location.search).has('touch') ||
    matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints>0
  const pads={enabled,steer:0,gas:0,brake:0,hand:false,clear(){}}
  if(!enabled) return pads
  document.body.classList.add('touch')
  if(!document.documentElement.requestFullscreen) document.getElementById('full').hidden=true
  const clear=[]
  for(const key of ['steer','brake','gas','hand']){
    const analog=key==='steer'
    const button=document.getElementById(analog?'steering':key)
    let pointer=null
    function turn(e){
      if(pointer!==e.pointerId) return
      const rect=button.getBoundingClientRect()
      const u=(e.clientX-rect.left)/rect.width-.5
      pads.steer=Math.sign(u)*Math.min(1,Math.max(0,(Math.abs(u)-.04)/.33))
      button.style.setProperty('--axis',(50+pads.steer*36)+'%')
    }
    function release(e){
      if(e&&pointer!==e.pointerId) return
      pointer=null
      pads[key]=key==='hand'?false:0
      button.classList.remove('pressed')
      if(analog) button.style.removeProperty('--axis')
    }
    clear.push(release)
    button.addEventListener('pointerdown',e=>{
      e.preventDefault()
      if(pointer!==null) return
      pointer=e.pointerId
      button.setPointerCapture(pointer)
      button.classList.add('pressed')
      if(analog) turn(e)
      else pads[key]=key==='hand'?true:1
      start()
    })
    if(analog) button.addEventListener('pointermove',turn)
    for(const type of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(type,release)
    button.addEventListener('contextmenu',e=>e.preventDefault())
  }
  pads.clear=()=>clear.forEach(fn=>fn())
  window.addEventListener('orientationchange',pads.clear)
  return pads
}
