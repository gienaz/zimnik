import * as T from 'three'
const white='#fffef4',red='#d82328',ink='#141716',blue='#165ebd'
export const kinds={'3.4':'truck','6.16':'stopLine','8.3.1':'arrowRight','8.3.2':'arrowLeft','8.1.1':'distance','8.2.1':'extent','5.5':'oneway','2.1':'priority','2.2':'endPriority','2.4':'yield','2.5':'stop','3.1':'entry','3.2':'closed','3.24':'speed','3.27':'noStopping','3.28':'noParking','1.2':'rail','1.17':'bump','1.23':'children','5.19.1':'crossing','5.19.2':'left','5.20':'hump','5.16':'bus','6.4':'parking','6.9.1':'direction','Т.1':'signal','П.1':'pedestrian'}
export function outline(kind){
  if(['priority','endPriority'].includes(kind))return [[192,0],[384,192],[192,384],[0,192]]
  if(kind==='yield')return [[0,0],[384,0],[192,384]]
  if(['rail','bump','children'].includes(kind))return [[192,0],[384,384],[0,384]]
  if(['truck','stop','entry','closed','speed','noStopping','noParking'].includes(kind)){
    const n=kind==='stop'?8:48
    return Array.from({length:n},(_,i)=>{
      const a=Math.PI*(2*i+1)/n,r=192/Math.cos(Math.PI/n)
      return [192+r*Math.cos(a),192+r*Math.sin(a)]
    })
  }
  return [[0,0],[384,0],[384,384],[0,384]]
}
export function size(kind){
  if(kind==='direction')return [3.4,1.7]
  if(['stopLine','arrowLeft','arrowRight','distance','extent'].includes(kind))return [.76,.36]
  if(kind==='bus')return [.7,1.04]
  if(['yield','rail','bump','children'].includes(kind))return [.93,.81]
  if(['priority','endPriority','crossing','left'].includes(kind))return [.94,.94]
  return [.76,.76]
}
function draw(c,{kind,text,limit,metres}){
  const shape=outline(kind)
  function poly(points,color){
    c.fillStyle=color;c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath();c.fill()
  }
  function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  function disc(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()}
  function line(points,w,color){
    c.strokeStyle=color;c.lineJoin='round';c.lineCap='round';c.lineWidth=w;c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.stroke()
  }
  const scale=(k,color,y0=192)=>poly(shape.map(([x,y])=>[192+(x-192)*k,y0+(y-y0)*k]),color)
  c.textAlign='center';c.textBaseline='middle'
  box(0,0,384,384,white)
  function person(x,y,k,run=true){
    c.save();c.translate(x,y);c.scale(k,k)
    disc(run?-13:0,-53,14,ink)
    line(run?[[-6,-28],[8,6],[29,34],[56,33]]:[[0,-28],[0,14],[0,56]],21,ink)
    line(run?[[5,6],[-17,26],[-37,53]]:[[0,16],[-12,56]],15,ink)
    line(run?[[-41,0],[-25,9],[-4,-22],[25,-14],[36,4]]:[[-23,11],[-17,-22],[17,-22],[23,11]],13,ink)
    c.restore()
  }
  if(kind==='direction'){
    box(0,0,384,384,blue);c.strokeStyle=white;c.lineWidth=6;c.beginPath();c.roundRect(7,7,370,370,12);c.stroke()
    c.scale(.375,.75);c.font='bold 104px "Bahnschrift",sans-serif'
    for(const [i,row] of (text||[]).entries()){
      const y=98+i*158
      c.save();c.translate(101,y);c.rotate([0,-Math.PI/2,Math.PI/2][i])
      poly([[-11,55],[-11,-5],[-41,1],[0,-58],[41,1],[11,-5],[11,55]],white)
      c.restore();c.fillStyle=white;c.fillText(row,571,y+5,810)
      if(i<2)box(36,y+77,952,3,'#ffffff90')
    }
  }else if(['priority','endPriority'].includes(kind)){
    scale(.98,ink);scale(.94,white);scale(.74,ink);scale(.71,'#ffc900')
    if(kind==='endPriority')for(let t=-2;t<=2;t++)line([[70+t*9,314+t*9],[314+t*9,70+t*9]],7,ink)
  }else if(kind==='yield'){
    scale(.98,red,128);scale(.68,white,128)
  }else if(kind==='stop'){
    scale(.93,red);c.fillStyle=white;c.font='bold 118px "Bahnschrift",sans-serif';c.fillText('STOP',192,202,310)
  }else if(['rail','children','bump'].includes(kind)){
    scale(.98,red,256);scale(.72,white,256)
    if(kind==='bump'){
      c.fillStyle=ink;c.beginPath();c.moveTo(91,318);c.bezierCurveTo(145,318,141,244,192,244);c.bezierCurveTo(243,244,239,318,293,318);c.lineTo(293,334);c.lineTo(91,334);c.fill()
    }else if(kind==='rail'){
      box(113,270,158,32,ink);box(126,236,49,36,ink);box(213,215,45,60,ink)
      box(224,225,21,29,white);box(114,232,67,11,ink)
      for(let x=140;x<260;x+=46)disc(x,318,17,ink)
      for(let i=0;i<4;i++)disc(151+i*16,215-i*15,8+i*2,ink)
    }else{
      person(176,244,1.18);person(230,283,.78);line([[211,241],[202,287]],9,ink)
    }
  }else if(kind==='bus'){
    box(9,6,366,372,blue);box(34,24,316,217,white)
    c.fillStyle=ink;c.beginPath();c.roundRect(62,89,260,92,16);c.fill()
    for(let x=76;x<302;x+=47)box(x,100,41,38,white)
    for(const x of [109,270]){disc(x,183,24,white);disc(x,183,19,ink)}
  }else if(kind==='distance'||kind==='extent'){
    box(4,8,376,368,ink);box(10,20,364,344,white)
    if(kind==='extent')for(const x of [48,336]){
      box(x-7,120,14,200,ink)
      poly([[x-22,149],[x,58],[x+22,149]],ink)
    }
    c.fillStyle=ink;c.scale(1,2);c.font='bold 114px "Bahnschrift",sans-serif'
    c.fillText(String(metres??100)+' м',192,102,kind==='extent'?224:328)
  }else if(kind==='oneway'){
    box(8,8,368,368,blue)
    poly([[153,336],[153,171],[87,171],[192,44],[297,171],[231,171],[231,336]],white)
  }else if(kind==='parking'){
    box(8,8,368,368,blue);box(105,58,46,270,white);disc(191,142,84,white);disc(191,142,41,blue)
    box(146,58,46,43,white);box(146,183,46,43,white);box(151,101,40,82,blue)
  }else if(['stopLine','arrowRight','arrowLeft'].includes(kind)){
    box(4,8,376,368,ink);box(12,24,360,336,white)
    if(kind==='stopLine'){
      c.fillStyle=ink;c.scale(1,2);c.font='bold 130px "Bahnschrift",sans-serif';c.fillText('СТОП',192,103,340)
    }else{
      if(kind==='arrowLeft'){c.translate(384,0);c.scale(-1,1)}
      poly([[38,151],[250,151],[247,68],[352,192],[247,316],[250,233],[38,233]],ink)
    }
  }else if(kind==='truck'){
    disc(192,192,187,red);disc(192,192,154,white)
    box(156,120,151,94,ink);box(78,212,229,16,ink)
    poly([[78,215],[78,181],[105,141],[146,141],[146,215]],ink)
    poly([[89,183],[111,153],[130,153],[130,183]],white)
    for(const x of [116,254]){disc(x,232,29,white);disc(x,232,24,ink);disc(x,232,9,white)}
  }else if(['entry','closed','speed','noParking','noStopping'].includes(kind)){
    disc(192,192,186,red)
    if(kind==='entry'){box(49,156,286,72,white);return}
    const parking=kind.startsWith('no')
    disc(192,192,145,parking?blue:white)
    if(parking)line([[81,81],[303,303]],35,red)
    if(kind==='noStopping')line([[303,81],[81,303]],35,red)
    if(kind==='speed'){c.fillStyle=ink;c.font='bold 198px "Bahnschrift",sans-serif';c.fillText(String(limit??40),192,202,244)}
  }else{
    if(kind==='left'){c.translate(384,0);c.scale(-1,1)}
    box(0,0,384,384,'#e3ff18');box(38,38,308,308,ink);box(42,42,300,300,white);box(50,50,284,284,blue)
    poly([[192,69],[59,306],[325,306]],white)
    if(kind==='hump'){
      c.fillStyle=ink;c.beginPath();c.arc(192,281,75,Math.PI,2*Math.PI);c.fill();box(106,274,172,12,ink)
    }else{
      for(let i=-2;i<=2;i++){
        const x=192+47*i
        poly([[x-11,283],[x+11,283],[x+15+i*4,306],[x-15+i*4,306]],ink)
      }
      disc(177,147,14,ink)
      poly([[184,161],[204,172],[228,181],[237,212],[227,217],[216,191],[203,187],[195,216],[227,265],[211,274],[180,231],[170,248],[144,270],[132,256],[154,235],[170,203],[155,215],[130,219],[128,209],[150,202],[166,183]],ink)
    }
  }
}
// Shared atlas. Allocate cells only for plate graphics actually used, with a gutter.
const pages=new WeakMap()
export function paintPlate(light,spec,geometry){
  let bank=pages.get(light)
  if(!bank){bank={cells:new Map()};pages.set(light,bank)}
  const key=JSON.stringify([spec.kind,spec.text,spec.limit,spec.metres])
  if(!bank.cells.has(key)){
    if(!bank.page||bank.page.index===32){
      const canvas=document.createElement('canvas');canvas.width=2048;canvas.height=1024
      const map=new T.CanvasTexture(canvas)
      map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
      bank.page={index:0,map,c:canvas.getContext('2d')}
    }
    const {c,map}=bank.page,i=bank.page.index++,u=(i%8)*256+4,v=(i>>3)*256+4
    c.save();c.translate(u,v);c.scale(248/384,248/384);draw(c,spec);c.restore()
    map.needsUpdate=true
    bank.cells.set(key,{map,u,v})
  }
  const {map,u,v}=bank.cells.get(key)
  const uv=geometry.attributes.uv
  for(let k=0;k<uv.count;k++)uv.setXY(k,(u+248*uv.getX(k))/2048,1-(v+248*(1-uv.getY(k)))/1024)
  return map
}
