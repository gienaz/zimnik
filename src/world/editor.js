import * as T from 'three'
import {city,elevation,contains} from './network.js'
import {groups,readChanges,storageKey,validate} from './changes.js'
import {styles,houseStyle} from './facades.js'
import {kinds} from './infrastructure/atlas.js'

const $=id=>document.getElementById(id)
const titles={building:'Здание',sign:'Знак',lamp:'Фонарь',store:'Организация',bump:'Неровность'}
const style=document.createElement('style')
style.textContent=`
#survey {position:fixed;left:14px;top:14px;z-index:5;background:#121e26f2;color:#e6edf2;border:1px solid #425562;border-radius:13px;padding:15px;width:min(310px,45vw);max-height:calc(100vh - 28px);overflow:auto;font:13px/1.4 "Segoe UI",sans-serif;box-shadow:0 8px 30px #0004}
#survey h3{margin:0;font-size:17px}#survey p{margin:7px 0;color:#a8c3cf}
#survey button,#survey input,#survey select{padding:6px 8px;border:1px solid #465967;background:#21333f;color:white;border-radius:6px;min-width:0}
#survey input{cursor:text;user-select:text}
#survey .line{display:flex;gap:5px;margin:6px 0;flex-wrap:wrap}
#survey .line>*{flex:1 1 auto}#survey label{display:grid;grid-template-columns:42% 58%;align-items:center;margin:4px 0}
#survey button:hover{background:#385361}#survey #applyEdit{background:#f5bc75;color:#211a17;font-weight:bold}
#survey output{display:block;color:#ffd494;overflow-wrap:anywhere}#survey hr{border:0;border-top:1px solid #394e59}
#survey a{color:#f5bc75} #handles{position:fixed;inset:0;pointer-events:none}
`
export function editor(scene,camera,renderer,world,params){
  const canvas=renderer.domElement
  $('status').hidden=true
  const overlay=document.createElement('canvas'),ui=document.createElement('aside')
  overlay.id='handles';ui.id='survey'
  document.head.append(style);document.body.append(overlay,ui)
  const ctx=overlay.getContext('2d'),keys=new Set(),projected=[]
  const all=Object.entries(groups).flatMap(([kind,list])=>list.map(o=>({kind,o})))
  const norm=s=>s.toLowerCase().replace(/улица|ул\.|[ ,.-]/g,'').replaceAll('ё','е')
  ui.innerHTML=`<h3>Черепаново · редактор</h3>
    <div class="line"><input id="destination" list="locations" placeholder="Адрес или название"><datalist id="locations"></datalist><button id="jump">К адресу</button></div>
    <div class="line"><button id="topCam">Сверху</button><button id="flyCam">Свободная</button><button id="layers">Метки</button></div>
    <output id="where"></output><p>WASD — полёт, Q/E — высота. Правой кнопкой вращайте камеру. Щелчок выбирает объект, Shift + щелчок переносит его.</p>
    <div class="line"><select id="newKind"><option value="sign">Знак</option><option value="bump">Неровность</option><option value="store">Магазин</option><option value="lamp">Фонарь</option></select><button id="insert">+ На карту</button></div>
    <hr><output id="note">Выберите объект или поставьте новый.</output><form id="record"></form><hr>
    <div class="line"><button id="undo">Отменить</button><button id="export">Экспорт</button><button id="import">Импорт</button></div>
    <input type="file" id="jsonFile" hidden accept=".json"><a href="?">Вернуться за руль</a>`
  const destinations=new Map()
  for(const {o} of all){
    const label=[o.name,o.address].filter(Boolean).join(' · ')
    if(label)destinations.set(label,o)
    if(o.address&&o.name)destinations.set(o.address,o)
  }
  for(const r of city.roads)if(r.name&&!destinations.has(r.name)){
    const [x,z]=r.points[Math.floor(r.points.length/2)];destinations.set(r.name,{x,z})
  }
  const choices=[...destinations.keys()].sort()
  for(const k of choices)$('locations').append(new Option(k,k))
  let x=world.home.x,z=world.home.z,h=45,yaw=0,pitch=-1.57,show=true,selected=null,inserting=false,look=false
  try{const p=JSON.parse(sessionStorage.getItem('city-camera'));if(p)[x,z,h,yaw,pitch]=p}catch{}
  const pos=params.get('eye')?.split(',').map(Number)
  if(pos?.length===5&&pos.every(Number.isFinite)){[x,z,h,yaw,pitch]=pos;show=false;ui.hidden=true}
  const note=t=>$('note').textContent=t
  const top=()=>{h=52;pitch=-Math.PI/2;yaw=0}
  $('topCam').onclick=top
  $('flyCam').onclick=()=>{h=3.4;pitch=-.08}
  $('layers').onclick=()=>show=!show
  $('jump').onclick=()=>{
    const q=norm($('destination').value)
    const target=destinations.get(choices.find(k=>norm(k)===q)||choices.find(k=>norm(k).includes(q)))
    if(!target)return note('Адрес не найден')
    x=target.x;z=target.z;top()
    const found=all.find(item=>item.o===target)
    if(found)select(found.kind,found.o)
  }
  $('destination').onkeydown=e=>{if(e.key==='Enter')$('jump').click()}
  const historyKey=storageKey+'.undo'
  function save(rows,push=true){
    try{
      const valid=validate(rows)
      if(push){
        const undo=JSON.parse(sessionStorage.getItem(historyKey)||'[]')
        sessionStorage.setItem(historyKey,JSON.stringify([...undo.slice(-19),readChanges()]))
      }
      sessionStorage.setItem('city-camera',JSON.stringify([x,z,h,yaw,pitch]))
      localStorage.setItem(storageKey,JSON.stringify(valid));location.reload()
    }catch(e){note(e.message)}
  }
  $('undo').onclick=()=>{
    const undo=JSON.parse(sessionStorage.getItem(historyKey)||'[]')
    if(!undo.length)return note('Нет действий для отмены')
    const rows=undo.pop();sessionStorage.setItem(historyKey,JSON.stringify(undo));save(rows,false)
  }
  $('export').onclick=()=>{
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify(readChanges(),null,2)],{type:'application/json'}))
    a.download='overrides.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  }
  $('import').onclick=()=>$('jsonFile').click()
  $('jsonFile').onchange=async e=>{
    try{const file=e.target.files[0];if(file)save(JSON.parse(await file.text()))}catch(error){note(error.message)}
  }
  function select(kind,o){
    selected={kind,o};inserting=false
    const form=$('record');form.replaceChildren()
    note([titles[kind],o.name,o.address,o.id,o.verificationStatus||'manual'].filter(Boolean).join(' · '))
    if(o.name==='Вокзал Черепаново'){
      selected=null;form.onsubmit=null
      return note('Вокзал · отдельная модель, геометрия в landmarks.js')
    }
    const fields=[]
    function field(key,title,value,choices){
      const label=document.createElement('label'),input=document.createElement(choices?'select':'input')
      label.textContent=title;input.name=key
      if(choices)for(const [id,name] of Object.entries(choices))input.add(new Option(name,id))
      const numeric=typeof value==='number'
      if(!choices&&numeric){input.type='number';input.step='any';input.required=true}
      input.value=numeric?Math.round(value*10000)/10000:value??''
      fields.push([key,input,numeric]);label.append(input);form.append(label)
    }
    field('x','X · восток',o.x);field('z','Z · юг',o.z)
    field('heading','Поворот, °',(o.heading||0)*180/Math.PI)
    if(!['lamp','bump'].includes(kind))field('scale','Масштаб',o.scale??1)
    if(kind==='building'){
      const p=o.h[0],area=Math.abs(T.ShapeUtils.area(p.map(a=>new T.Vector2(...a))))
      field('style','Модель',houseStyle(o.h,area).style,styles.map(s=>s.name));field('floors','Этажи',o.floors)
    }
    if(kind==='lamp'){
      field('temperature','Цвет',o.temperature||'led',{led:'Холодный',sodium:'Натриевый',warm:'Тёплый'})
      field('intensity','Яркость',o.intensity??1);field('height','Высота, м',o.height??7)
    }
    if(kind==='sign'){
      const codes=Object.keys(kinds).filter(k=>!['direction','pedestrian','signal'].includes(kinds[k])||k===o.code)
      field('code','Код',o.code||'2.1',Object.fromEntries(codes.map(v=>[v,v])))
      field('limit','Для 3.24, км/ч',o.limit??40)
    }
    if(kind==='store'){
      field('name','Название',o.name||'');field('address','Адрес',o.address||'');field('signage','Вывеска',o.signage||'')
      field('brand','Бренд',o.brand||'');field('category','Категория',o.category||'other')
      field('driveX','X въезда',o.parkingEntrance?.[0]?.toString()||'')
      field('driveZ','Z въезда',o.parkingEntrance?.[1]?.toString()||'')
    }
    if(kind==='bump'){
      field('type','Профиль',o.type||'rubber',{rubber:'Резина',asphalt:'Асфальт',raised:'Переход',damaged:'Разбитый'})
      field('height','Высота, м',o.height??.06);field('length','Длина, м',o.length??.95);field('width','Ширина, м',o.width??6)
    }
    field('evidence','Источник',o.evidence||'')
    field('observed','Дата съёмки',o.observed||'')
    fields.at(-1)[1].type='date'
    field('precision','Координаты',o.precision||'estimated',{estimated:'Оценка',map:'По карте',photo:'По фото',survey:'Замер на месте'})
    const bar=document.createElement('div');bar.className='line'
    bar.innerHTML='<button id="applyEdit">Применить</button><button id="cancelEdit" type="button">Сбросить</button>'
    form.append(bar)
    const commit=(deleted=false)=>{
      const row={id:o.id,kind,deleted,date:new Date().toISOString()}
      for(const [key,el,num] of fields)row[key]=num?Number(el.value):el.value
      row.heading*=Math.PI/180
      if(kind==='store'&&(row.driveX||row.driveZ)){
        if(!row.driveX||!row.driveZ)return note('Заполните обе координаты въезда')
        row.parkingEntrance=[Number(row.driveX),Number(row.driveZ)]
      }
      if(kind==='store'&&(o.detached||!o.buildingId||Math.hypot(row.x-o.x,row.z-o.z)>.1||Math.abs(row.heading)>.001))row.detached=true
      save([...readChanges().filter(r=>r.id!==o.id),row])
    }
    form.onsubmit=e=>{e.preventDefault();commit()}
    $('cancelEdit').onclick=()=>{selected=null;form.replaceChildren();note('Выбор снят')}
    if(kind!=='building'){
      const remove=document.createElement('button');remove.type='button';remove.textContent='Убрать';remove.onclick=()=>commit(true);bar.append(remove)
    }
  }
  $('insert').onclick=()=>{inserting=true;note('Щёлкните на земле в месте установки')}
  const ray=new T.Raycaster(),v=new T.Vector3()
  function ground(e){
    ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-e.clientY/innerHeight*2},camera)
    const d=ray.ray.direction
    if(d.y>-.015)return null
    let y=elevation(x,z)
    for(let i=0;i<5;i++){ray.ray.at((y-camera.position.y)/d.y,v);y=world.terrain(v.x,v.z).height}
    if(Math.hypot(v.x-x,v.z-z)>150)return null
    return {x:+v.x.toFixed(2),z:+v.z.toFixed(2)}
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onpointerdown=e=>{
    if(e.button===2){look=true;canvas.setPointerCapture(e.pointerId);return}
    const point=ground(e)
    if(inserting||e.shiftKey&&selected){
      if(!point)return note('Выберите место на земле в пределах 150 м')
      if(inserting){
        const kind=$('newKind').value
        select(kind,{...point,id:kind+'-'+Date.now(),heading:world.nearest(point.x,point.z).heading})
      }else for(const k of ['x','z'])$('record').elements[k].value=point[k]
      return
    }
    const hits=projected.map(p=>({...p,d:Math.hypot(p.u-e.clientX,p.v-e.clientY)})).filter(p=>p.d<14).sort((a,b)=>a.d-b.d)
    if(hits.length){
      const hit=hits[(hits.findIndex(v=>v.o===selected?.o)+1)%hits.length]
      return select(hit.kind,hit.o)
    }
    const house=point&&groups.building.find(o=>contains(o.h[0],point.x,point.z))
    if(house)select('building',house)
  }
  canvas.onlostpointercapture=()=>look=false
  canvas.onpointermove=e=>{
    if(!look)return
    yaw+=e.movementX*.004;pitch=Math.max(-Math.PI/2,Math.min(1.3,pitch-e.movementY*.004))
  }
  canvas.onwheel=e=>h=Math.min(115,Math.max(1.3,h*Math.exp(e.deltaY*.001)))
  window.onkeydown=e=>{if(!/INPUT|SELECT/.test(e.target.tagName))keys.add(e.code)}
  window.onkeyup=e=>keys.delete(e.code)
  window.onblur=()=>keys.clear()
  const delta=(a,b)=>Number(keys.has('Key'+a))-Number(keys.has('Key'+b))
  let last=0
  function frame(now){
    const step=Math.min(.08,(now-last)*.001)*(keys.has('ShiftLeft')?55:Math.max(6,h*.6));last=now
    const r=delta('D','A')*step,f=delta('W','S')*step
    x+=Math.cos(yaw)*r+Math.sin(yaw)*f;z+=Math.sin(yaw)*r-Math.cos(yaw)*f
    h=Math.min(115,Math.max(1.3,h+delta('E','Q')*step))
    const y=elevation(x,z)
    camera.position.set(x,y+h,z);camera.rotation.set(pitch,-yaw,0,'YXZ')
    world.update({x,y:h>4?y+200:y,z,heading:yaw},0,0)
    renderer.render(scene,camera)
    $('where').textContent='X '+x.toFixed(1)+'   Z '+z.toFixed(1)+'   ↑ '+h.toFixed(1)+' м · '+(city.lat-z/city.Z).toFixed(6)+', '+(city.lon+x/city.X).toFixed(6)
    projected.length=0;ctx.clearRect(0,0,innerWidth,innerHeight)
    if(show)for(const item of all){
      const {kind,o}=item
      if(Math.abs(o.x-x)>140||Math.abs(o.z-z)>140)continue
      const yOff=kind==='building'?o.floors*3.22+1:kind==='lamp'?o.height:kind==='bump'?.24:2.7
      v.set(o.x,elevation(o.x,o.z)+yOff,o.z).project(camera)
      if(Math.abs(v.z)>1||Math.abs(v.x)>1||Math.abs(v.y)>1)continue
      const u=(1+v.x)*innerWidth/2,b=(1-v.y)*innerHeight/2
      projected.push({...item,u,v:b})
      ctx.beginPath();ctx.arc(u,b,selected?.o===o?8:4.5,0,Math.PI*2)
      ctx.fillStyle=({sign:'#ffa058',lamp:'#efe899',store:'#6ff2b4',building:'#80cafe',bump:'#fc789b'})[kind];ctx.fill()
      ctx.strokeStyle=selected?.o===o?'white':'#132533';ctx.stroke()
    }
    requestAnimationFrame(frame)
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
    renderer.setSize(innerWidth,innerHeight,false)
    overlay.width=innerWidth;overlay.height=innerHeight
  }
  window.addEventListener('resize',resize);resize();requestAnimationFrame(frame)
}
