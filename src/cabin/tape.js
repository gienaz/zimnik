import * as T from 'three'
import {artwork} from './workshop.js'
import {auxiliary,drumReading,Gauges,needlePositions,PointerSprings,speedNeedle,speedTicks} from './gauges.js'

// Coordinates in the owner's photograph. The instrument carrier sits inside
// the existing 398 x 128 mm opening, behind the soft dashboard brow.
const X=x=>(x-480)*.000448
const Y=y=>(363-y)*.000412
const paper='#f3f2e7'
const glassEdge='#434851'
const warningX=[169,250,709,788]
const speedLabels=[284,337,392,433,469,506,550,596,661]
const font={
  '0':'M4 0 Q0 0 0 4 L0 24 Q0 28 4 28 Q8 28 8 24 L8 4 Q8 0 4 0 Z',
  '1':'M1 3 L5 0 L5 28',
  '2':'M0 5 L0 4 Q0 0 4 0 Q8 0 8 4 C8 11 0 18 0 26 L0 28 L8 28',
  '4':'M7 28 L7 0 L6 0 L0 20 L9 20',
  '6':'M8 4 Q8 0 4 0 Q0 0 0 5 L0 24 Q0 28 4 28 Q8 28 8 24 L8 15 Q8 11 4 11 Q0 11 0 15',
  '8':'M4 0 Q0 0 0 4 L0 9 Q0 13 4 13 Q8 13 8 9 L8 4 Q8 0 4 0 Z M4 13 Q0 13 0 17 L0 24 Q0 28 4 28 Q8 28 8 24 L8 17 Q8 13 4 13 Z'
}
function digits(c,label,x,y){
  const gap=11.8
  c.save()
  c.translate(x-(label.length-1)*gap*.5-4,y)
  c.lineWidth=2.32
  c.lineCap='square'
  c.lineJoin='round'
  c.strokeStyle=paper
  c.shadowColor='#d4deec82'
  c.shadowBlur=2.1
  for(const ch of label){
    c.stroke(new Path2D(font[ch]))
    c.translate(gap,0)
  }
  c.restore()
}
function gradient(c,y,h,stops){
  const g=c.createLinearGradient(0,y,0,y+h)
  for(const [pos,col] of stops)g.addColorStop(pos,col)
  return g
}
function circle(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
}
function line(c,x,y,u,v,width,color){
  c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
}
function round(c,x,y,w,h,r,col){
  c.fillStyle=col
  c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function speedo(c){
  for(const [i,k] of speedTicks.entries()){
    const [a,b,x,y]=k
    line(c,a,b,x,y,3.25,paper)
    if(i){
      const p=speedTicks[i-1]
      line(c,(a+p[0])*.5+(x-a)*.39,321.5,(x+p[2])*.5,329,2.7,'#c4ccd3')
    }
    digits(c,String(i*20),speedLabels[i],281)
  }
  for(const [i,x] of warningX.entries()){
    circle(c,x,298,11,'#4a4e54')
    circle(c,x,297,10.3,'#050508')
    circle(c,x,297,8.6,['#062923','#062040','#290d11','#290d11'][i])
    circle(c,x-3.5,293,1.7,'#a4cad958')
    line(c,x-4,303,x+4,303,1,'#a4cad928')
  }
}
function lower(c){
  for(const {center:x,label,labels} of auxiliary){
    const base=gradient(c,377,53,[[0,'#05060a'],[.27,'#191d20'],[.79,'#202327'],[1,'#0b0e0e']])
    const inset=gradient(c,373,57,[[0,'#080a0c'],[.4,'#060609'],[1,glassEdge]])
    round(c,x-46,371,92,76,6,'#0d1014')
    round(c,x-43,374,86,55,5,inset)
    round(c,x-41,376,82,51,4,base)
    c.textAlign='center'
    c.font='bold 12px Arial'
    for(const [i,text] of labels.entries()){
      const u=i/(labels.length-1)-.5
      c.fillStyle=paper
      c.fillText(text,x+u*58,387,labels.length===4?17.5:23)
      circle(c,x+u*48,404,3.1,'#ebdab4')
    }
    // Spaced lettering on a common strip below the four openings.
    c.font='bold 13px Arial'
    c.fillStyle='#d5d9da'
    for(let j=0;j<label.length;j++)c.fillText(label[j],x+13.35*(j-(label.length-1)*.5),442,12.5)
    line(c,x-38,446,x+38,446,.7,'#292e34')
  }
  round(c,420,434,120,34,5,'#41464b')
  round(c,421,434,118,32,4,'#07090c')
  line(c,426,465,534,465,1.9,'#818383')
  line(c,430,437,530,437,1.55,'#34383c')
}
function faceTexture(){
  return artwork(2048,720,c=>{
    c.scale(2048/900,720/320)
    c.translate(-30,-205)
    c.fillStyle='#05070a'
    c.fill(new Path2D('M55 457 L92 264 Q99 220 151 220 L810 220 Q860 220 868 264 L905 457 Q911 505 860 505 L100 505 Q49 505 55 457 Z'))
    const plate=gradient(c,247,223,[
      [0,'#08090e'],[.11,'#171c21'],[.25,'#252b30'],[.43,'#101318'],
      [.45,'#060709'],[.70,'#181d22'],[.93,'#0d1015'],[1,'#06080a']
    ])
    const mask=new Path2D('M91 442 L108 283 Q112 252 145 252 L810 252 Q844 252 849 283 L870 442 Q872 463 853 465 L110 465 Q90 465 91 442 Z')
    c.save()
    c.clip(mask)
    c.fillStyle=plate;c.fillRect(65,247,825,230)
    for(let y=252;y<345;y+=2.16){
      line(c,95,y,868,y,.73,'#afcad714')
      line(c,95,y+1,868,y+1,.7,'#08050838')
    }
    speedo(c)
    for(let y=345;y<=470;y+=5.28){
      line(c,85,y,878,y,1.6,'#010306')
      line(c,85,y+1.8,878,y+1.8,.81,'#8899ad6e')
    }
    lower(c)
    const shadow=c.createLinearGradient(86,0,873,0)
    for(const [p,a] of [[0,.82],[.094,.10],[.51,0],[.905,.1],[1,.82]])
      shadow.addColorStop(p,'rgba(3,4,9,'+a+')')
    c.fillStyle=shadow
    c.fillRect(86,248,790,226)
    let seed=7459
    const random=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
    for(let i=0;i<14900;i++){
      c.fillStyle=i%2?'#fbffff0f':'#06070937'
      c.fillRect(86+random()*790,249+random()*217,.41+random()*1.65,.44+random())
    }
    c.restore()
    c.strokeStyle='#020306';c.lineWidth=5;c.stroke(mask)
  })
}

// A second print represents the light transmitted by the legends, not by
// the panel itself. Two hooded bulbs wash the speed scale. The four small
// instrument wells have separate apertures with a dim reflection on the lip.
function bulbMask(print){
  return artwork(1536,544,(c,w,h)=>{
    c.scale(w/900,h/320)
    c.translate(-30,-205)
    c.fillStyle='#000'
    c.fillRect(30,205,900,320)
    const pool=(x,y,rx,ry,amount)=>{
      c.save()
      c.translate(x,y)
      c.scale(rx,ry)
      const g=c.createRadialGradient(0,0,0,0,0,1)
      for(const [k,a] of [[0,1],[.22,.95],[.6,.51],[.84,.13],[1,0]])
        g.addColorStop(k,'rgba(255,255,255,'+(amount*a)+')')
      c.fillStyle=g
      c.fillRect(-1,-1,2,2)
      c.restore()
    }
    c.globalCompositeOperation='lighter'
    pool(350,287,208,115,.99)
    pool(580,289,214,106,.95)
    for(const [i,{center:x}] of auxiliary.entries()){
      pool(x+(i%2===0?7:-7),393,82,78,i===1?.94:.98)
      pool(x,442,63,26,.28)
    }
    c.globalCompositeOperation='multiply'
    c.drawImage(print.image,30,205,900,320)
    c.globalCompositeOperation='lighter'
    for(const {center:x} of auxiliary){
      pool(x,377,38,6,.22)
      pool(x,425,39,5,.13)
    }
    pool(351,265,100,24,.107)
    pool(573,265,106,26,.091)
  })
}

// Four continuous rounded returns in the moulded black Bakelite surround.
function outline(w,h,taper,r,z){
  const out=[]
  for(let corner=0;corner<4;corner++){
    const right=corner===0||corner===3,top=corner<2
    const x=480+(right?1:-1)*(w/2-r-(top?taper:0)),y=363+(top?-1:1)*(h/2-r)
    for(let i=0;i<=8;i++){
      const a=(corner+i/8)*Math.PI/2
      out.push([X(x+r*Math.cos(a)),Y(y-r*Math.sin(a)),z])
    }
  }
  out.push(out[0])
  return out
}
function surround(){
  const p=[],idx=[]
  const sections=[[895,314,37,50,-.009],[894,314,37,49,.002],
    [892,309,37,49,.006],[881,301,37,47,.009],[860,287,36,42,.010],
    [842,271,32,39,.009],[837,268,32,38,.007],[831,262,32,36,.005],
    [824,255,31,34,.0048],[814,249,29,31,.0054],[804,239,27,29,.0041],
    [792,230,25,26,.001],[788,227,24,25,-.003]]
  for(const [i,part] of sections.entries()){
    const row=outline(...part),m=row.length
    for(const [j,point] of row.entries()){
      const k=p.length/3
      p.push(...point)
      if(i&&j)idx.push(k-m-1,k-m,k,k,k-1,k-m-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
// Spring clips fold back over the lip at the centre and the four corners.
function retainers(){
  const p=[],idx=[]
  const folds=[[-9,-4],[-9,6],[-7,9],[-3,10.7],[4,10.9],[6,10],[7,7]]
  for(const [cx,cy,a] of [[480,215,0],[480,511,180],[81,272,-81],[879,272,81],
    [50,486,-127],[910,486,127]]){
    const rad=a*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad)
    for(const [i,[y,d]] of folds.entries()){
      const k=p.length/3
      for(const x of [-5,5])p.push(X(cx+x*c-y*s),Y(cy+y*c+x*s),d*.001)
      if(i)idx.push(k-2,k,k-1,k-1,k,k+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  return geo
}
function mileage(body){
  const w=64,h=90
  const map=artwork(w*2,h*11,c=>{
    c.font='bold 89px Arial';c.textAlign='center'
    for(let i=0;i<=10;i++)for(let col=0;col<2;col++){
      c.fillStyle=gradient(c,i*h,h,[[0,'#7f817a'],[.23,'#dedfd4'],[.58,'#f7f6ea'],[1,'#acaea6']])
      c.fillRect(col*w,i*h,w,h)
      c.fillStyle=col?'#c4231f':'#141415'
      c.fillText(String(i%10),col*w+w/2,i*h+77,43)
    }
  })
  const geo=new T.BufferGeometry(),p=[],uv=[],idx=[]
  for(let i=0;i<6;i++){
    const x=480+(i-2.5)*16
    for(const [a,b] of [[-6,456],[6,456],[6,439],[-6,439]]){
      p.push(X(x+a),Y(b),.002)
      uv.push((i===5?.5:0)+(a<0?.015:.485),1)
    }
    const k=i*4
    idx.push(k,k+1,k+2,k,k+2,k+3)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  const attr=new T.Float32BufferAttribute(uv,2)
  attr.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('uv',attr)
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({map,color:0xdbd8cb,roughness:.69,
    emissive:0xffaf59,emissiveMap:map})
  body.add(new T.Mesh(geo,mat))
  let last=-1
  return (metres,brightness)=>{
    mat.emissiveIntensity=.38*brightness
    if(last===metres)return
    last=metres
    for(let i=0;i<6;i++){
      const n=drumReading(metres,i)
      for(let j=0;j<4;j++)attr.setY(i*4+j,1-(n+(j<2?.99:.01))/11)
    }
    attr.needsUpdate=true
  }
}

// The five indicators share one buffer. Needle tips pivot towards the same
// engraved dots as the printed scale. The pivots themselves sit below the mask.
function hands(body){
  const geo=new T.BufferGeometry(),idx=[],colors=[],normals=[],uv=[]
  const pos=new T.Float32BufferAttribute(new Float32Array(5*3*4*3),3)
  pos.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
    const k=(i*3+j)*4
    idx.push(k,k+2,k+1,k,k+3,k+2)
    const color=new T.Color((i===0?[0x110309,0xf21b52,0xff9f80]:[0x250c05,0xff622a,0xffc98d])[j])
    for(let n=0;n<4;n++){
      colors.push(color.r,color.g,color.b)
      normals.push(0,0,1)
      uv.push((j+.5)/4,i===0?.75:.25)
    }
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  const tint=new T.DataTexture(new Uint8Array([
    0,0,0,255, 255,86,26,255, 255,167,78,255, 0,0,0,255,
    0,0,0,255, 255,39,18,255, 255,136,81,255, 0,0,0,255
  ]),4,2)
  tint.colorSpace=T.SRGBColorSpace
  tint.needsUpdate=true
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.44,
    emissive:0xffffff,emissiveMap:tint})
  const mesh=new T.Mesh(geo,mat)
  mesh.frustumCulled=false
  body.add(mesh)
  function lineQuad(i,j,x1,y1,x2,y2,r){
    const k=(i*3+j)*4,z=.0022+j*.00032
    const len=Math.hypot(x1-x2,y1-y2)
    const dx=(y2-y1)*r/len,dy=(x1-x2)*r/len
    pos.setXYZ(k,X(x1-dx*.8),Y(y1-dy*.8),z)
    pos.setXYZ(k+1,X(x1+dx*.8),Y(y1+dy*.8),z)
    pos.setXYZ(k+2,X(x2+dx),Y(y2+dy),z)
    pos.setXYZ(k+3,X(x2-dx),Y(y2-dy),z)
  }
  function hand(i,x,y,u,v){
    lineQuad(i,0,x+1.9,y+2,u+1.9,v+2,3.7)
    lineQuad(i,1,x,y,u,v,3.35)
    lineQuad(i,2,x-.6,y,u-.6,v,1.1)
  }
  return (g,offset,brightness)=>{
    mat.emissiveIntensity=1.07*brightness
    const [a,b]=speedNeedle(g.kph+offset[0])
    hand(0,a,330.5,b,342)
    const values=needlePositions(g)
    for(let i=0;i<4;i++){
      const x=auxiliary[i].center,t=T.MathUtils.clamp(values[i]+offset[i+1],0,1)-.5
      const slope=48*t/40
      hand(i+1,x+54*t,399+6*t*t,x+19*slope,425)
    }
    pos.needsUpdate=true
  }
}
function jewel(body,x,color){
  const mat=new T.MeshStandardMaterial({color,emissive:color,roughness:.26})
  const disk=new T.Mesh(new T.CircleGeometry(.00345,20),mat)
  disk.position.set(X(x),Y(297),.0018)
  body.add(disk)
  return disk
}
function cover(body){
  // The curved cover and the printed surfaces use the same physical lighting
  // pass as the vinyl. Its moving reflections are occluded by the real window
  // masks in nightLighting, including the shadow behind the A-pillar.
  const geometry=new T.PlaneGeometry(.36,.099,16,3)
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)/.18,y=p.getY(i)/.0495
    p.setX(i,p.getX(i)*(1-.029*y))
    p.setZ(i,.0018*(1-x*x)+.0008*(1-y*y))
  }
  geometry.computeVertexNormals()
  const material=new T.MeshStandardMaterial({
    color:0x465763,metalness:.17,roughness:.24,envMapIntensity:1.05,
    transparent:true,opacity:.15,depthWrite:false
  })
  const lens=new T.Mesh(geometry,material)
  lens.position.z=.005
  lens.renderOrder=1
  body.add(lens)
}

export function createCluster(root){
  const body=new T.Group()
  body.name='Комбинация приборов'
  body.position.set(0,-.178,-.783)
  body.rotation.x=-.146
  root.add(body)
  const rim=new T.MeshStandardMaterial({color:0x17191e,metalness:.17,roughness:.26,side:T.DoubleSide})
  body.add(new T.Mesh(surround(),rim))
  body.add(new T.Mesh(retainers(),new T.MeshStandardMaterial({
    color:0xaca8a0,metalness:.79,roughness:.28,side:T.DoubleSide
  })))
  const print=faceTexture()
  const face=new T.MeshStandardMaterial({map:print,alphaTest:.5,roughness:.58,
    emissive:0xffac58,emissiveMap:bulbMask(print)})
  const background=new T.Mesh(new T.PlaneGeometry(X(930)-X(30),Y(205)-Y(525)),face)
  background.position.y=Y(365)
  body.add(background)
  const odometer=mileage(body),move=hands(body)
  const green=jewel(body,warningX[0],0x117851)
  const blue=jewel(body,warningX[1],0x1866dd)
  const brake=jewel(body,warningX[2],0xf23825)
  const alarm=jewel(body,warningX[3],0xff3921)
  cover(body)
  const gauges=new Gauges()
  const springs=new PointerSprings()
  function update(s,dt,view){
    gauges.step(s,dt)
    springs.step(s,dt)
    const brightness=(view.inspect?.065:1)*(gauges.voltage/13.85)**3
    face.emissiveIntensity=1.07*brightness
    move(gauges,springs.offset,brightness)
    odometer(view.distance||0,brightness)
    green.visible=!!view.turnSignal
    blue.visible=!!view.highBeam
    brake.visible=!!s.handbrake
    alarm.visible=gauges.water>=104||gauges.oil<.55
  }
  update.gauges=gauges
  return update
}
