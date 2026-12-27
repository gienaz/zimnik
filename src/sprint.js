import * as T from 'three'
import {rivalCar} from './rivals/car.js'
import {createSprint,drivers,length} from './race.js'

const $=id=>document.getElementById(id)
const {min,max,cos,sin,abs}=Math
const clock=t=>max(0,t).toFixed(2).replace('.',',')+' с'
function finishLine(scene,net,p){
  const line=new T.Group()
  line.position.set(p.x,net.terrain(p.x,p.z).height,p.z)
  line.rotation.y=-p.heading
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=80
  const c=canvas.getContext('2d')
  c.fillStyle='#151516';c.fillRect(0,0,1024,80)
  c.fillStyle='#fff3df'
  for(let i=0;i<51;i++)for(let j=0;j<4;j++)
    if((i+j)%2===0&&(i<17||i>33))c.fillRect(i*20,j*20,20,20)
  c.font='bold 54px Arial';c.textAlign='center';c.fillText('ФИНИШ',512,60)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sign=new T.Mesh(new T.PlaneGeometry(9.9,.78),new T.MeshBasicMaterial({map,side:T.DoubleSide}))
  sign.position.y=4.38;line.add(sign)
  for(const side of [-1,1]){
    const pole=new T.Mesh(new T.CylinderGeometry(.058,.058,5.1,8),new T.MeshBasicMaterial({color:0x72604b}))
    pole.position.set(side*4.92,2.13,0);line.add(pole)
    const beacon=new T.Mesh(new T.SphereGeometry(.112,10,7),new T.MeshBasicMaterial({color:0xff8727}))
    beacon.position.set(side*4.92,4.84,0);line.add(beacon)
  }
  line.visible=false;scene.add(line)
  return line
}
export function sprintUI(scene,world,input,motor,restart){
  const sprint=createSprint(world)
  const raceBox=$('raceBox'),split=$('split'),signal=$('signal')
  const cars=new Map()
  let current=null,line=null,paused=false,lastCount=0
  function stop(){
    if(current)current.body.visible=false
    current=null
    world.rival.y=-1000
    if(line)line.visible=false
    split.hidden=signal.hidden=true
    document.body.classList.remove('racing')
    sprint.stop()
  }
  function open(){
    if(raceBox.open)return
    const s=sprint.state
    paused=input.paused
    $('raceTitle').textContent=s?.result?({win:'Ты победил',lose:'Соперник быстрее',off:'Заезд прерван'}[s.result]):'Выбери соперника'
    $('raceDetails').textContent=s?.result?s.result==='off'?'Ты покинул трассу или не уложился в 90 секунд.':
      drivers[s.id].name+' · Время победителя '+clock(s.time)+' · Отрыв '+Math.round(abs(s.player-s.distance))+' м':
      input.manual?'Старт через 3 секунды. Включена механика. Переключай передачи кнопками − и + или клавишами Q и E.':
        'Старт через 3 секунды. Держи газ и следи за дорогой. Москвич сам переключает четыре передачи.'
    $('raceLeave').hidden=!s
    $('raceBack').hidden=!!s?.result
    raceBox.showModal()
    if(s)$(s.id==='jetta'?'raceJetta':'raceVaz').focus()
    input.pause(true)
  }
  function close(leave=false){
    if(leave||sprint.state?.result){
      const s=sprint.state
      if(s?.result)restart(sprint.track.at(min(length,max(0,s.player)),1.74),false)
      stop();paused=false
    }
    raceBox.close();input.pause(paused)
  }
  function start(id){
    stop()
    const start=sprint.start(id)
    if(!cars.has(id))cars.set(id,rivalCar(scene,id))
    current=cars.get(id)
    current.body.visible=true
    if(!line)line=finishLine(scene,world,sprint.track.at(length))
    lastCount=4
    if(raceBox.open)raceBox.close()
    input.pause(false)
    restart(start)
    $('raceName').textContent=drivers[id].name
    split.style.setProperty('--other',drivers[id].color)
    split.hidden=false
    document.body.classList.add('racing')
  }
  $('raceVaz').onclick=()=>start('vaz')
  $('raceJetta').onclick=()=>start('jetta')
  $('raceBack').onclick=()=>close()
  $('raceLeave').onclick=()=>close(true)
  raceBox.oncancel=e=>{e.preventDefault();close()}
  input.openSprint=open
  function render(view,dt){
    const s=sprint.state
    if(!s)return
    const p=s.opponent
    const d=abs(s.distance-s.player)
    current.body.visible=d<115
    const y=world.terrain(p.x,p.z).height
    const h=t=>world.terrain(p.x+t*sin(p.heading),p.z-t*cos(p.heading)).height
    const pitch=(h(1.22)-h(-1.22))/2.44
    const lamp=world.lamps[0]
    const lit=lamp?min(1,85/(42+(p.x-lamp.x)**2+(p.z-lamp.z)**2)):0
    if(current.body.visible)current.update({...p,y,pitch},s.speed,dt,lit)
    world.rival.set(p.x,y,p.z,p.heading)
    line.visible=s.player>length-125
    if(s.time<-.8&&!view.mode)view.yaw=-1.39*(1-Math.cos(Math.PI*min(1,(-s.time-.8)/1.22)))/2
    const count=Math.max(0,Math.ceil(-s.time))
    if(count!==lastCount){motor.hit(count?.2:.34,count?520:960,.16);lastCount=count}
    signal.hidden=s.time>.65
    signal.textContent=count||'СТАРТ'
    signal.style.color=count?'#ffc182':'#b8f3cd'
    const gap=Math.round(s.player-s.distance)
    $('raceGap').textContent=gap===0?'Вровень':(gap>0?'+':'−')+abs(gap)+' м'
    $('raceTime').textContent=clock(s.time)
    $('raceLeft').textContent=Math.max(0,Math.ceil(length-s.player))+' м до финиша'
    const progress=n=>min(100,max(0,n/length*100))+'%'
    split.querySelector('i').style.left=progress(s.player)
    split.querySelector('em').style.left=progress(s.distance)
    if(s.result&&!input.paused)open()
  }
  return {start,open,stop,render,step:sprint.step,get state(){return sprint.state}}
}
