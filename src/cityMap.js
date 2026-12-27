import {createRouter,guidance} from './navigation.js'
import {musicPlayer} from './music.js'
import {createMiniMap,drawRoute,metres} from './minimap.js'
import roadFurniture from './signLocations.json' with {type:'json'}
import {stores} from './world/commercial/sites.js'
import {categories,clean,searchSites,clusters,destination,icon} from './places.js'
// Offline north-up map. The game and the map use the same metric coordinates.
const $=id=>document.getElementById(id)
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b))
const short=s=>s.replace(/улица/gi,'ул.').replace(/переулок/gi,'пер.').replace(/проспект/gi,'пр.')
const norm=s=>s.toLowerCase().replaceAll('ё','е').trim()

export function createCityMap(data,input,teleport){
  const atlas=$('atlas'), canvas=$('mapCanvas'), c=canvas.getContext('2d')
  const search=$('mapSearch'), results=$('mapResults'), current=$('street')
  const roads=new Map(), streets=new Map(), rail=new Path2D(), all=[]
  let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
  const path=(p,pts)=>{
    if(!pts.length) return
    p.moveTo(...pts[0])
    for(let i=1;i<pts.length;i++) p.lineTo(...pts[i])
  }
  for(const r of data.roads){
    const width=Math.max(2,Math.round(r.width||6))
    if(!roads.has(width)) roads.set(width,new Path2D())
    path(roads.get(width),r.points)
    for(let i=1;i<r.points.length;i++){
      const [x,z]=r.points[i-1],[x2,z2]=r.points[i],dx=x2-x,dz=z2-z
      const length=Math.hypot(dx,dz)
      if(length<.01) continue
      west=Math.min(west,x,x2);east=Math.max(east,x,x2)
      north=Math.min(north,z,z2);south=Math.max(south,z,z2)
      const seg={x,z,dx,dz,length,width,name:r.name||'',oneway:r.oneway,closed:r.closed||['private','no'].includes(r.access)}
      all.push(seg)
      if(!r.name) continue
      if(!streets.has(r.name)) streets.set(r.name,{name:r.name,label:short(r.name),segments:[],width,length:0})
      const st=streets.get(r.name)
      st.segments.push(seg)
      st.width=Math.max(width,st.width)
      st.length+=length
    }
  }
  for(const pts of data.rails||[]) path(rail,pts)
  const lines=[...roads].sort(([a],[b])=>a-b)
  const names=[...streets.values()].sort((a,b)=>b.width-a.width||b.length-a.length)
  const places=(data.places||[]).filter(p=>!stores.some(s=>s.name.startsWith(p.name)&&Math.hypot(p.x-s.x,p.z-s.z)<80))
    .sort((a,b)=>Number(b.name==='Вокзал Черепаново')-Number(a.name==='Вокзал Черепаново'))
  function centre(points){
    const [x,z]=points.reduce(([x,z],[u,v])=>[x+u,z+v],[0,0])
    return {x:x/points.length,z:z/points.length}
  }
  const addresses=(data.houses||[]).filter(h=>h[5]).map(h=>({
    ...centre(h[0]),name:h[5],key:clean(h[5]),number:h[5].split(', ')[1]
  }))
  const directions=all.filter(s=>s.oneway&&!s.closed)
  const parking=(data.parking||[]).map(({id,points,name,address,parkingEntrance})=>{
    const {x,z}=centre(points)
    const p=parkingEntrance?nearest(...parkingEntrance):nearest(x,z)
    return {id:'parking-'+id,x,z,name:name||'Парковка',category:'parking',access:p?[p.x,p.z]:null,
      address:address||p?.name||'Черепаново',accessStatus:parkingEntrance?'parkingEntrance':'estimated'}
  })
  const sites=[...stores,...parking]
  const footways=new Path2D()
  for(const p of data.pathsOnFoot||[])path(footways,p.points)
  const readSet=key=>{
    try{return new Set(JSON.parse(localStorage.getItem(key)||'[]'))}catch{return new Set()}
  }
  const favorites=readSet('zimnik.favorites'),hidden=readSet('zimnik.filters')
  const save=(key,values)=>{try{localStorage.setItem(key,JSON.stringify([...values]))}catch{}}
  const markers=[]
  const distances=new Map()
  const junctions={300509261:'Р-256 / Сузун',748741866:'Романова / Спирякова',1105800308:'Романова / Партизанская',1204233141:'Советская / Свободная'}
  const signals=roadFurniture.signals.map(([id,x,z])=>({name:'Светофор · '+junctions[id],x,z}))
  const directory=[...places,...names,...signals]
  const polygons=pts=>{
    const layer=new Path2D()
    for(const shape of pts||[]){path(layer,shape);layer.closePath()}
    return layer
  }
  const water=polygons(data.water),trees=polygons(data.woods)
  const parkingAreas=polygons((data.parking||[]).map(p=>p.points))
  // A neighbourhood only draws the building tiles intersecting the viewport.
  const tiles=new Map()
  for(const [poly] of data.houses||[]){
    if(!poly.length) continue
    const [x,z]=poly[0],u=Math.floor(x/512),v=Math.floor(z/512)
    const key=u+','+v
    if(!tiles.has(key)) tiles.set(key,{x:u*512+256,z:v*512+256,p:new Path2D()})
    const tile=tiles.get(key)
    path(tile.p,poly);tile.p.closePath()
  }
  const mini=createMiniMap(all,tiles,rail)
  let router,preview,route=null,goal=null,info=null,nextDraw=0,retry=0
  const plan=p=>(router??=createRouter(data.roads,data))(car,p)
  input.stereo=musicPlayer()
  $('mapData').onclick=e=>{
    if(e.currentTarget.protocol==='blob:') return
    e.currentTarget.href=URL.createObjectURL(new Blob([JSON.stringify({...data,roadFurniture})],{type:'application/json'}))
  }
  if(!all.length){west=north=-500;east=south=500}
  let car={x:0,z:0,heading:0},street='',cx=0,cz=0,k=1,w=1,h=1,ratio=1
  let fit=.05,chosen=null,pending=false,tracking=true,nextPhoneDraw=0
  const screen=(x,z)=>[w/2+(x-cx)*k,h/2+(z-cz)*k]
  const world=(x,y)=>[cx+(x-w/2)/k,cz+(y-h/2)/k]
  function nearest(x,z,segments=all){
    let min=Infinity,best=null
    for(const r of segments){
      if(r.closed)continue
      const t=clamp(((x-r.x)*r.dx+(z-r.z)*r.dz)/(r.length*r.length),0,1)
      const px=r.x+t*r.dx,pz=r.z+t*r.dz,d=(px-x)**2+(pz-z)**2
      if(d<min){min=d;best={x:px,z:pz,name:r.name}}
    }
    return best
  }
  function repaint(){
    cx=clamp(cx,west-80,east+80);cz=clamp(cz,north-80,south+80)
    if(pending) return
    pending=true
    requestAnimationFrame(()=>{pending=false;if(!atlas.hidden&&!$('navApp').hidden) draw()})
  }
  function zoom(factor,x=w/2,y=h/2,dx=0,dy=0){
    if(dx||dy||x!==w/2||y!==h/2)tracking=false
    const [u,v]=world(x,y)
    k=clamp(k*factor,fit,6)
    cx=u-(x+dx-w/2)/k;cz=v-(y+dy-h/2)/k
    repaint()
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    ratio=Math.min(2,devicePixelRatio||1)
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
    fit=Math.min(.75,Math.max(100,w-138)/(east-west+100),Math.max(80,h-156)/(south-north+100))
    k=Math.max(k,fit)
  }
  const localZoom=()=>clamp(Math.min(w/1480,h/720),.42,1.2)
  function setPoint(p){
    if(p)tracking=false
    chosen=p
    preview=p&&(!p.site||destination(p.site))?plan(p):null
    $('siteCard').hidden=!p?.site
    $('navApp').querySelector('.atlas-action').hidden=!!p?.site
    if(p?.site)showCard(p.site)
    $('goThere').hidden=!p||!!p?.site
    $('routeGo').hidden=!preview
    $('routeEnd').hidden=!!p||!goal
    $('mapTip').hidden=!!p||!!goal
    $('mapCaption').textContent=p?(preview?'МАРШРУТ · '+metres(preview.length):'НЕТ ПРОЕЗДА'):
      goal?(info?'ОСТАЛОСЬ · '+metres(info.left):'НЕТ ПРОЕЗДА'):'МАШИНА'
    $('mapLocation').textContent=p||goal?((p||goal).name||'Точка на карте'):(street||'Черепаново')
    repaint()
  }
  function overview(path){
    if(!path)return
    tracking=false
    const xs=path.points.map(p=>p.x),zs=path.points.map(p=>p.z)
    const x=Math.min(...xs),z=Math.min(...zs),dx=Math.max(...xs)-x,dz=Math.max(...zs)-z
    k=clamp(Math.min((w-121)/(dx+40),Math.max(60,h-152)/(dz+40)),fit,1.25)
    cx=x+dx/2+18/k;cz=z+dz/2+6/k
    repaint()
  }
  function locate(){
    tracking=true
    cx=car.x;cz=car.z;k=Math.max(fit,localZoom())
    setPoint(null)
  }

  function draw(){
    c.setTransform(ratio,0,0,ratio,0,0)
    c.fillStyle='#111c22';c.fillRect(0,0,w,h)
    const grid=10**Math.floor(Math.log10(500/k))*k
    c.lineWidth=1;c.strokeStyle='#a7ccdf0c';c.beginPath()
    for(let i=(w/2-cx*k)%grid;i<w;i+=grid){c.moveTo(i,0);c.lineTo(i,h)}
    for(let j=(h/2-cz*k)%grid;j<h;j+=grid){c.moveTo(0,j);c.lineTo(w,j)}
    c.stroke()
    c.save()
    c.translate(w/2-cx*k,h/2-cz*k);c.scale(k,k)
    c.fillStyle='#1d3632';c.fill(trees)
    c.fillStyle='#214962';c.fill(water)
    if(k>.19){
      c.globalAlpha=clamp((k-.19)*4)
      c.fillStyle='#31434b';c.strokeStyle='#44545d';c.lineWidth=.8/k
      for(const tile of tiles.values()){
        if(Math.abs(tile.x-cx)>w/(2*k)+500||Math.abs(tile.z-cz)>h/(2*k)+500) continue
        c.fill(tile.p)
        if(k>.45) c.stroke(tile.p)
      }
      c.globalAlpha=1
    }
    c.lineCap='round';c.lineJoin='round'
    function line(path,color,width){
      c.strokeStyle=color;c.lineWidth=width;c.stroke(path)
    }
    if(k>.38){
      c.setLineDash([2/k,3/k]);line(footways,'#768c98',1.5/k);c.setLineDash([])
      c.fillStyle='#264963';c.fill(parkingAreas)
    }
    for(const [width,p] of lines) line(p,'#25343c',width+Math.min(28,8/k))
    for(const [width,p] of lines) line(p,width>=10?'#bb986e':width>=7?'#74868d':'#52646f',Math.max(width,1.25/k))
    c.lineCap='butt'
    line(rail,'#86959a',Math.max(1.6,2.4/k))
    c.setLineDash([5/k,4/k]);line(rail,'#15212a',Math.max(1,1.4/k));c.setLineDash([])
    if(k>.85){
      for(const s of directions){
        if(s.length*k<21)continue
        c.save()
        c.translate(s.x+s.dx/2,s.z+s.dz/2)
        c.rotate(Math.atan2(s.dz,s.dx)+(Number(s.oneway)<0?Math.PI:0))
        c.scale(1/k,1/k)
        c.beginPath();c.moveTo(-3,-3);c.lineTo(2,0);c.lineTo(-3,3)
        lineCurrent('#c4d5db',1.7)
        c.restore()
      }
      for(const {point:[x,z]} of data.gates||[]){
        c.beginPath();c.moveTo(x-4/k,z-4/k);c.lineTo(x+4/k,z+4/k)
        c.moveTo(x-4/k,z+4/k);c.lineTo(x+4/k,z-4/k)
        lineCurrent('#ff9e82',2/k)
      }
    }
    function lineCurrent(color,width){
      c.strokeStyle=color;c.lineWidth=width;c.stroke()
    }
    if(preview||route)drawRoute(c,preview||route,k,preview?null:info)
    c.restore()
    const [px,py]=screen(car.x,car.z)
    const occupied=[[px,py,24,24]]
    if(chosen){
      const [x,y]=screen(chosen.x,chosen.z)
      occupied.push([x,y,19,28])
    }
    c.lineJoin='round';c.textAlign='center';c.textBaseline='middle'
    function label(text,x,y,angle,place,house=false){
      if(y<60||y>h-68||x<8||x>w-56) return false
      c.font=(house?'500 10px':place?'600 13px':'500 12px')+' "Segoe UI", Arial, sans-serif'
      const a=c.measureText(text).width*.5+6
      const rw=Math.abs(Math.cos(angle))*a+9,rh=Math.abs(Math.sin(angle))*a+9
      if(x<rw||x>w-rw||y<rh||y>h-rh) return false
      for(const [u,v,b,d] of occupied) if(Math.abs(x-u)<rw+b&&Math.abs(y-v)<rh+d) return false
      occupied.push([x,y,rw,rh])
      c.save();c.translate(x,y);c.rotate(angle)
      c.lineWidth=3.6;c.strokeStyle='#111a20'
      c.strokeText(text,0,0)
      c.fillStyle=house?'#a4b9c4':place?'#fcd09c':'#dbe3e6'
      c.fillText(text,0,0)
      c.restore()
      return true
    }
    if(k>.15)for(const p of signals){
      const [x,y]=screen(p.x,p.z)
      c.fillStyle='#09121a';c.fillRect(x-4,y-9,8,18)
      for(const [i,color] of ['#ff645f','#ffc469','#71deab'].entries()){
        c.fillStyle=color;c.beginPath();c.arc(x,y+5*(i-1),2,0,Math.PI*2);c.fill()
      }
      occupied.push([x,y,7,12])
    }
    markers.length=0
    const active=chosen?.site||goal?.site
    const groups=clusters(active?sites.filter(s=>s!==active):sites,screen,w,h,k,hidden)
    if(active){
      const [x,y]=screen(active.x,active.z)
      groups.unshift({x,y,sites:[active]})
    }
    for(const group of groups){
      let {x,y,sites:members}=group
      if(x<0||x>w||y<0||y>h)continue
      // Move a crowded marker off the player or a signal, retaining its anchor.
      const free=([a,b])=>a>15&&a<w-15&&b>74&&b<h-82&&
        !(a>w-65&&Math.abs(b-h/2)<92)&&
        !occupied.some(([u,v,rx,ry])=>Math.abs(a-u)<rx+14&&Math.abs(b-v)<ry+14)
      const next=[[x,y],[x-33,y],[x+33,y],[x,y-45],[x,y+45],[x-33,y-34],[x-33,y+34]].find(free)
      if(!next)continue
      if(next[0]!==x||next[1]!==y){
        c.beginPath();c.moveTo(x,y);c.lineTo(...next);c.lineWidth=1.4;c.strokeStyle='#a6beca';c.stroke()
      }
      const [a,b]=next
      markers.push({...group,x:a,y:b})
      occupied.push([a,b,14,14])
      if(members[0]===active){
        c.beginPath();c.arc(a,b,16,0,2*Math.PI);c.fillStyle='#ffbf7a';c.fill()
      }
      icon(c,members[0],a,b,13,members.length)
    }
    for(const p of places){
      if(!p.name) continue
      const [x,y]=screen(p.x,p.z)
      if(label(p.name,x,y-14,0,true)){
        c.beginPath();c.arc(x,y,3,0,2*Math.PI);c.fillStyle='#ffd29a';c.fill()
      }
    }
    for(const st of names){
      if(st.length*k<88||k<.14&&st.width<7) continue
      let candidate=null,best=-Infinity
      for(const s of st.segments){
        const [x,y]=screen(s.x+s.dx*.5,s.z+s.dz*.5)
        const edge=Math.min(x,w-x,y-52,h-y-62)
        if(edge<10) continue
        const score=Math.min(edge,130)+Math.min(s.length*k,170)
        if(score>best){candidate=[x,y,Math.atan(s.dz/(s.dx||1e-7))];best=score}
      }
      if(candidate) label(st.label,...candidate,false)
    }
    if(k>.56)for(const g of markers)if(g.sites.length===1)label(g.sites[0].name,g.x,g.y+24,0,true)
    if(k>1.6)for(const a of addresses){
      if(!a.number||Math.abs(a.x-cx)>w/(2*k)||Math.abs(a.z-cz)>h/(2*k))continue
      label(a.number,...screen(a.x,a.z),0,false,true)
    }
    if(chosen){
      const [x,y]=screen(chosen.x,chosen.z)
      c.save();c.translate(x,y)
      c.beginPath();c.arc(0,0,11,0,Math.PI*2);c.lineWidth=2.5;c.strokeStyle='#ffbf7a';c.stroke()
      c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.fillStyle='#ffe2b9';c.fill()
      c.restore()
    }
    c.save();c.translate(px,py);c.rotate(car.heading)
    c.beginPath();c.moveTo(0,0);c.arc(0,0,54,-2.15,-.99);c.closePath()
    const cone=c.createRadialGradient(0,0,0,0,0,54)
    cone.addColorStop(0,'#86d6ff99');cone.addColorStop(1,'#86d6ff00')
    c.fillStyle=cone;c.fill()
    c.beginPath();c.moveTo(0,-14);c.lineTo(10,11);c.lineTo(0,7);c.lineTo(-10,11);c.closePath()
    c.fillStyle='#79d5ff';c.strokeStyle='#09202f';c.lineWidth=5;c.stroke();c.fill()
    c.lineWidth=1.5;c.strokeStyle='#fff';c.stroke()
    c.restore()
    const fog=c.createLinearGradient(0,0,0,h)
    fog.addColorStop(0,'#080e13d9');fog.addColorStop(.28,'#080e1300')
    fog.addColorStop(.74,'#080e1300');fog.addColorStop(1,'#080e1399')
    c.fillStyle=fog;c.fillRect(0,0,w,h)
    const m=[1,2,5,10,20,50,100,200,500,1000,2000,5000].filter(t=>k*t<95).pop()||1
    const x=16,y=h-82
    if(h<305)return
    c.textAlign='left';c.font='12px "Segoe UI", Arial';c.lineWidth=1.5;c.strokeStyle=c.fillStyle='#d6dfe3'
    c.strokeStyle='#131b22';c.strokeText(metres(m),x,y-12);c.fillText(metres(m),x,y-12)
    c.strokeStyle='#d6dfe3'
    c.beginPath();c.moveTo(x,y-4);c.lineTo(x,y);c.lineTo(x+k*m,y);c.lineTo(x+k*m,y-4);c.stroke()
  }

  const fingers=new Map()
  const local=(x,y)=>input.phone.local(x,y)
  let origin=null
  function dismissSearch(){
    results.hidden=true;search.blur()
    $('savedSites').setAttribute('aria-expanded','false')
    $('mapFilters').setAttribute('aria-expanded','false')
  }
  canvas.onpointerdown=e=>{
    dismissSearch()
    if(e.button!==0||fingers.size===2) return
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    origin=fingers.size===1?[e.clientX,e.clientY]:null
  }
  canvas.onpointermove=e=>{
    const pos=fingers.get(e.pointerId)
    if(!pos) return
    const [x,y]=pos,[oldX,oldY]=local(x,y),[newX,newY]=local(e.clientX,e.clientY)
    const dx=newX-oldX,dy=newY-oldY
    if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>6) origin=null
    if(fingers.size===2){
      const [a,b]=[...fingers.values()].find(v=>v!==pos)
      const scale=Math.hypot(e.clientX-a,e.clientY-b)/Math.max(1,Math.hypot(x-a,y-b))
      zoom(scale,...local((x+a)/2,(y+b)/2),dx/2,dy/2)
    }else if(!origin) zoom(1,...local(x,y),dx,dy)
    else return
    fingers.set(e.pointerId,[e.clientX,e.clientY])
  }
  canvas.onpointerup=e=>{
    if(fingers.delete(e.pointerId)&&origin){
      const [x,y]=local(e.clientX,e.clientY)
      const hit=markers.find(g=>Math.hypot(g.x-x,g.y-y)<16)
      if(!hit)setPoint(nearest(...world(x,y)))
      else if(hit.sites.length===1)selectSite(hit.sites[0])
      else{
        tracking=false
        cx=hit.sites[0].x;cz=hit.sites[0].z;k=Math.min(6,k*2.5)
        setPoint(null)
        showSites(hit.sites)
      }
    }
    origin=null
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{fingers.delete(e.pointerId)}
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-.0017*clamp(e.deltaY*(e.deltaMode?18:1),-420,420)),...local(e.clientX,e.clientY))
  },{passive:false})
  $('zoomIn').onclick=()=>zoom(1.5)
  $('zoomOut').onclick=()=>zoom(1/1.5)
  $('centerCar').onclick=()=>{search.value='';dismissSearch();locate()}
  $('fitTown').onclick=()=>{tracking=false;cx=(west+east)/2;cz=(north+south)/2;k=fit;repaint()}
  function selectSite(site){
    dismissSearch()
    search.value=site.name
    const access=destination(site)
    const point=access||{x:site.x,z:site.z,name:site.name,site}
    const wide=w>h
    k=clamp(Math.min(1.6,130/(Math.hypot(site.x-point.x,site.z-point.z)+1)),fit,6)
    cx=(site.x+point.x)/2-(wide?130:0)/k
    cz=(site.z+point.z)/2+(wide?0:63)/k
    setPoint(point)
  }
  function showCard(site){
    const ctx=$('siteIcon').getContext('2d')
    ctx.clearRect(0,0,80,80)
    icon(ctx,site,40,40,38)
    $('siteName').textContent=site.name
    $('siteCategory').textContent=categories[site.category]||categories.other
    $('siteAddress').textContent=(site.address||'Адрес уточняется')+
      (['address-proxy','address-conflict','photo-estimate'].includes(site.verificationStatus)?' · точка примерная':'')
    $('siteHours').textContent=site.openingHours==='24/7'?'Круглосуточно':site.openingHours||''
    $('siteAccess').textContent=preview?metres(preview.length)+' по дорогам · '+
      (site.accessStatus==='parkingEntrance'?'Въезд на парковку':'Подъезд оценочный'):'Нет доступного проезда'
    $('siteRoute').hidden=!preview
    $('siteRoute').onclick=()=>$('routeGo').click()
    $('siteClose').onclick=()=>{search.value='';setPoint(null)}
    const star=$('siteStar')
    const update=()=>{
      const on=favorites.has(site.id)
      star.setAttribute('aria-pressed',String(on))
      star.textContent=on?'В избранном':'В избранное'
    }
    star.onclick=()=>{
      if(favorites.has(site.id))favorites.delete(site.id)
      else favorites.add(site.id)
      save('zimnik.favorites',favorites)
      update()
    }
    update()
  }
  function showSites(list){
    results.replaceChildren()
    results.hidden=false
    results.scrollTop=0
    for(const site of list){
      if(!distances.has(site.id)){
        const p=destination(site)
        distances.set(site.id,p?plan(p)?.length:null)
      }
    }
    const distance=s=>distances.get(s.id)??Infinity
    for(const site of [...list].sort((a,b)=>distance(a)-distance(b))){
      const row=document.createElement('button')
      row.className='siteRow'
      const badge=document.createElement('canvas')
      badge.width=badge.height=56
      icon(badge.getContext('2d'),site,28,28,26)
      const details=document.createElement('b'),address=document.createElement('em')
      address.textContent=site.address||categories[site.category]
      details.textContent=site.name;details.append(address)
      const length=document.createElement('output')
      length.textContent=Number.isFinite(distance(site))?metres(distance(site)):'—'
      row.append(badge,details,length)
      row.onclick=()=>selectSite(site)
      results.append(row)
    }
  }
  function message(text){
    const line=document.createElement('span')
    line.textContent=text
    results.append(line)
  }
  function panel(button){
    const open=button.getAttribute('aria-expanded')==='true'
    dismissSearch()
    if(open)return false
    button.setAttribute('aria-expanded','true')
    search.value=''
    showSites([])
    return true
  }
  $('savedSites').onclick=e=>{
    if(!panel(e.currentTarget))return
    const saved=sites.filter(s=>favorites.has(s.id))
    showSites(saved)
    if(!saved.length)message('Здесь появятся избранные места. Открой карточку и нажми «В избранное».')
  }
  $('mapFilters').classList.toggle('filtered',hidden.size>0)
  $('mapFilters').onclick=e=>{
    if(!panel(e.currentTarget))return
    message('Показывать на карте')
    for(const [id,title] of Object.entries(categories)){
      const count=sites.filter(s=>s.category===id).length
      if(!count)continue
      const toggle=document.createElement('button')
      toggle.className='siteToggle'
      toggle.textContent=title+' · '+count
      toggle.setAttribute('aria-pressed',String(!hidden.has(id)))
      toggle.onclick=()=>{
        if(hidden.has(id))hidden.delete(id)
        else hidden.add(id)
        toggle.setAttribute('aria-pressed',String(!hidden.has(id)))
        $('mapFilters').classList.toggle('filtered',hidden.size>0)
        save('zimnik.filters',hidden);repaint()
      }
      results.append(toggle)
    }
  }
  search.oninput=search.onfocus=()=>{
    const q=norm(search.value)
    $('mapFilters').setAttribute('aria-expanded','false')
    $('savedSites').setAttribute('aria-expanded','false')
    showSites(q?searchSites(sites,q):sites.filter(s=>favorites.has(s.id)))
    const matches=q?directory.filter(st=>norm(st.name).includes(q)).slice(0,20):
      places.filter(p=>['Вокзал Черепаново','Газпромнефть','Дворец культуры','Администрация Черепановского района'].includes(p.name))
    if(q&&/\d/.test(q)){
      const key=clean(q)
      if(key)matches.push(...addresses.filter(a=>a.key===key))
    }
    if(!matches.length&&!results.children.length)message('Ничего не найдено')
    for(const st of matches){
      const item=document.createElement('button')
      item.textContent=st.name
      item.onclick=()=>{
        const stop=st.name==='Вокзал Черепаново'?streets.get('Вокзальная улица')?.segments:undefined
        const p=st.segments?nearest(car.x,car.z,st.segments):nearest(st.x,st.z,stop)
        if(!p) return
        search.value=st.name;dismissSearch()
        cx=p.x;cz=p.z;k=Math.max(localZoom(),1.1)
        setPoint({...p,name:st.name});overview(preview)
      }
      results.append(item)
    }
  }
  search.onkeydown=e=>{
    if(e.key==='Enter'){e.preventDefault();results.querySelector('button')?.click()}
  }
  function endRoute(){
    goal=route=info=null
    $('cue').hidden=true
    nextDraw=0
  }
  function close(instant=false){
    fingers.clear();dismissSearch()
    if(atlas.contains(document.activeElement))document.activeElement.blur()
    input.phone.hide(()=>{},instant)
  }
  input.closePhone=()=>close(true)
  $('mapClose').onclick=()=>close()
  $('goThere').onclick=()=>{
    if(!chosen)return
    endRoute();teleport(chosen.x,chosen.z);close()
  }
  $('routeGo').onclick=()=>{
    if(!chosen)return
    const latest=plan(chosen)
    if(!latest){setPoint(chosen);input.notify('Нет проезда к цели');return}
    goal=chosen;route=latest;info=guidance(route,car);retry=nextDraw=0
    search.value='';dismissSearch();locate()
  }
  $('routeEnd').onclick=()=>{endRoute();locate()}
  function switchTab(music){
    dismissSearch()
    $('navApp').hidden=music
    $('musicApp').hidden=!music
    $('musicTab').setAttribute('aria-pressed',String(music))
    $('mapsTab').setAttribute('aria-pressed',String(!music))
    if(!music){resize();repaint()}
  }
  $('musicTab').onclick=()=>switchTab(true)
  $('mapsTab').onclick=()=>switchTab(false)
  input.toggleMap=tab=>{
    if(!atlas.hidden&&!atlas.classList.contains('lower')){
      if(tab==='nav'){switchTab(false);locate()}else close()
      return
    }
    if(input.paused)input.pause(false)
    if(input.view.mode!==0)input.camera(0)
    input.phone.show()
    search.value='';results.hidden=true;distances.clear()
    const music=tab!=='nav'&&!$('musicApp').hidden
    switchTab(false);locate()
    if(music)switchTab(true)
  }
  window.addEventListener('resize',()=>{if(!atlas.hidden&&!$('navApp').hidden){resize();repaint()}})
  function follow(now){
    if(now<nextDraw)return
    nextDraw=now+80
    if(goal){
      info=route?guidance(route,car):null
      if((!info||info.error>14)&&now>=retry){
        retry=now+1200
        const updated=plan(goal)
        if(updated){
          route=updated;info=guidance(route,car)
        }else if(route){
          input.notify('Нет проезда к цели')
          route=info=null
        }
      }
      if(info?.arrived){
        input.notify('Вы на месте · '+(goal.name||'Точка на карте'))
        endRoute()
      }
    }
    if(!input.hidden)mini(car,route,info)
    if(!atlas.hidden&&now>=nextPhoneDraw){
      nextPhoneDraw=now+120
      if(!$('navApp').hidden&&!fingers.size){
        if(tracking){cx=car.x;cz=car.z}
        if(!chosen){
          const caption=goal?(info?'ОСТАЛОСЬ · '+metres(info.left):'НЕТ ПРОЕЗДА'):'МАШИНА'
          const location=goal?.name||street||'Черепаново'
          if($('mapCaption').textContent!==caption)$('mapCaption').textContent=caption
          if($('mapLocation').textContent!==location)$('mapLocation').textContent=location
          $('routeEnd').hidden=!goal;$('mapTip').hidden=!!goal
        }
        repaint()
      }
    }
  }
  let first=true
  return (s,streetName)=>{
    car=s
    follow(performance.now())
    if(street!==streetName){
      street=streetName||''
      current.textContent=short(street)
    }
    if(first){
      const params=new URLSearchParams(location.search)
      if(params.has('map')){
        input.toggleMap('nav')
        const site=sites.find(s=>s.id===params.get('place'))
        if(site)selectSite(site)
        else if(params.has('query')){
          search.value=params.get('query').slice(0,100)
          search.oninput()
        }
      }
    }
    first=false
  }
}
