import * as T from 'three'
import {elevation} from '../network.js'

// Original painted artwork. Colour, lettering and construction are estimates.
const palette={
  pyaterochka:['#cf1627','#fff9ed','#4da84d'],kb:['#ae0921','#fff8ee','#f5e2c5'],
  maria:['#155648','#65cd72','#155648'],magnit:['#db1825','#fffcf5','#db1825'],
  dns:['#e97627','#fff8eb','#ca6428'],novex:['#2474b6','#ffffff','#509cd8'],kiosk:['#383939','#ff643d','#fdd54c'],
  chn:['#161b1f','#f8e9d3','#e38624'],pivmag:['#56281a','#ffcf62','#bf712e'],
  probki:['#2d231d','#ffedb9','#c48337'],ozon:['#0e50db','#fafaff','#ea2973'],
  wb:['#95219e','#fff6ff','#d53384'],pharmacy:['#08745e','#f2fffa','#38e5a8'],
  beer:['#32241c','#edbf64','#b3894d'],food:['#176249','#fff8d2','#eae36f'],
  cafe:['#622622','#fff2d1','#e69d49'],fuel:['#104b89','#fbfcff','#4ea1ed'],
  repair:['#343e4a','#ffcb49','#d28420'],hotel:['#f9cf57','#aa1716','#a13924']
}
export const theme=o=>palette[o.brand]||palette[o.category]||['#353f4c','#fff1ce','#a94f38']

function panel(o){
  const a=document.createElement('canvas');a.width=1024;a.height=160
  const c=a.getContext('2d'),[bg,fg,trim]=theme(o)
  const circle=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
  c.fillStyle=bg;c.fillRect(0,0,1024,160)
  c.textAlign='center';c.textBaseline='middle'
  let x=512,w=935,font='900 111px "Segoe UI",sans-serif',text=o.signage||o.name
  if(o.brand==='pyaterochka'){
    circle(114,84,66,'white');circle(114,84,56,bg)
    c.fillStyle='white';c.font='italic 1000 109px "Segoe UI"';c.fillText('5',110,87)
    c.fillStyle=trim;c.beginPath();c.moveTo(119,39);c.quadraticCurveTo(141,0,200,10);c.quadraticCurveTo(164,54,119,39);c.fill()
    x=586;w=775;font='italic 900 130px "Segoe UI", sans-serif'
    c.fillRect(0,149,1024,11)
  }else if(o.brand==='kb'&&!o.signage){
    c.fillStyle=fg;c.fillRect(552,7,464,146)
    c.font='italic 900 115px Georgia,serif';c.fillText('Красное',263,82,467)
    c.fillStyle=bg;c.fillText('Белое',811,82,360)
    circle(551,82,67,fg);circle(551,82,59,bg)
    text='&';font='italic bold 100px Georgia';x=548;w=102
  }else if(o.brand==='maria'){
    c.fillStyle=trim;c.fillRect(0,6,1024,7);c.fillRect(0,147,1024,7)
    text=text.toUpperCase();font='900 140px "Segoe UI",sans-serif'
  }else if(o.category==='pharmacy'){
    c.fillStyle=fg;c.fillRect(74,25,37,110);c.fillRect(37,62,111,36);x=575;w=790
  }else if(o.category==='beer'){
    c.strokeStyle=trim;c.lineWidth=5;c.strokeRect(9,9,1006,142)
    for(const k of [1,-1]){
      c.save();c.translate(k===1?85:939,86);c.rotate(k*.28)
      for(let i=-3;i<4;i++)for(const s of [-1,1]){
        c.fillStyle=fg;c.beginPath();c.ellipse(10*s,i*14,6,14,-s*.65,0,Math.PI*2);c.fill()
      }c.restore()
    }
    text=text.toUpperCase();w=740
    font=o.brand==='probki'?'italic 900 121px Georgia':'900 122px Georgia'
  }else text=text.toUpperCase()
  c.font=font;c.fillStyle=fg;c.shadowColor='#190e0a92';c.shadowBlur=4;c.shadowOffsetY=4
  c.fillText(text,x,83,w)
  c.shadowOffsetY=0;c.shadowColor=fg;c.shadowBlur=9;c.fillText(text,x,80,w)
  const g=c.createLinearGradient(0,0,0,160);g.addColorStop(0,'#090b192f');g.addColorStop(.47,'#ffeabd0d');g.addColorStop(1,'#25130354')
  c.fillStyle=g;c.fillRect(0,0,1024,160)
  const map=new T.CanvasTexture(a);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
export function fascia(group,o,point,yaw,w,h){
  const map=panel(o)
  if(o.emblem){map.offset.x=.017;map.repeat.x=.19}
  const material=new T.MeshBasicMaterial({map,color:0xfff3e6})
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight = mix(outgoingLight,vec3(.004),1.-exp(-.00027*pow(1./gl_FragCoord.w,2.)));\n#include <opaque_fragment>')
  }
  const sign=new T.Mesh(new T.PlaneGeometry(w,h),material)
  sign.position.copy(point);sign.rotation.y=-yaw
  sign.name=o.id;sign.userData={lettering:true,id:o.id}
  group.add(sign)
}

export function storefront({store:o,side:s},mesh,group,base){
  const {x,z,nx,nz,len}=s,az=Math.atan2(-nx,nz),stand=s.i==null
  const yaw=stand&&o.heading!=null?o.heading:az
  const y=base??elevation(x,z)+.18
  const p=(r,h,d)=>new T.Vector3(x+r*Math.cos(yaw)-d*Math.sin(yaw),y+h,z+r*Math.sin(yaw)+d*Math.cos(yaw))
  const box=(r,h,d,w,t,b,c)=>mesh.box(p(r,h,d),w,t,b,yaw,c)
  const [bg,,trim]=theme(o),wide=Math.min(len*.97, o.category==='supermarket'?21:11)
  const w=Math.min(wide*.98,(stand?4.1:Math.max(4,Math.min(9,o.name.length*.88)))*(o.scale||1))
  const h=Math.max(.46,Math.min(1.24,w*.15)),top=stand?2.64:3.31
  if(stand){
    for(const k of [-1,1])box(k*w*.36,1.3,0,.09,3.36,.1,0x434144)
  }else{
    const half=wide/2
    box(0,1.33,.08,wide,3.83,.23,0x3e4445)
    box(0,top,.22,wide,h+.15,.31,bg)
    box(0,top-h/2,.38,wide,.09,.07,trim)
    box(0,top+h/2+.1,.25,wide+.08,.115,.56,0xcad3df)
    const lit=o.category==='beer'?[1.36,.69,.25]:[1.16,1.02,.77]
    // Recessed displays with a row of shelves behind projecting window frames.
    const panes=Math.max(0,Math.floor((half-1)/1.4)),span=(half-1.08)/(panes||1)
    for(const k of [-1,1]){
      box(k*(half-.105),1.24,.36,.21,2.82,.42,bg)
      for(let i=0;i<panes;i++){
        const r=k*(1+(i+.5)*span)
        box(r,1.39,.23,span-.07,1.97,.04,i%3===2?0x252b32:lit)
        for(let j=0;j<3;j++){
          box(r,.63+j*.41,.3,span-.04,.055,.13,0x48413b)
          for(let n=0;n<4;n++)box(r+span*(n-1.5)*.19,.79+j*.41,.28,.16,.25,.07,[0x825949,0x46543b,0xa19864,0x473533][(n+i+j)%4])
        }
        box(r+span*.48,1.41,.46,.075,2.21,.18,0xaaa69a)
        if(i%2===0){
          box(r,1.61,.481,span*.73,1.08,.037,bg)
          box(r,1.76,.509,span*.57,.41,.03,trim)
          for(let j=0;j<3;j++)box(r,1.29+j*.085,.51,span*(.29+.07*j),.035,.03,0xe9e3ce)
        }
      }
      box(k*.46,1.27,.41,.9,2.55,.16,0xabaea6)
      box(k*.46,1.39,.5,.76,1.94,.035,0x242d37)
      box(k*.13,1.18,.57,.038,.51,.14,0xd6d5cd)
    }
    box(0,.31,.33,wide,.19,.44,0x656165)
    box(0,2.51,.99,2.78,.13,1.61,bg);box(0,2.62,.99,2.79,.09,1.64,0xbcc9d7)
    box(0,2.42,1.17,1.35,.045,.19,[4.1,3.46,2.56])
    for(let j=0;j<3;j++)box(0,.14-j*.13,1+j*.34,2.54,.21,1.17,0x8e8880)
    for(const k of [-1,1]){
      mesh.rod(p(k*1.2,1.14,.6),p(k*1.2,.85,2.12),.05,0xacb5bc,true)
      for(const d of [.61,2.1])box(k*1.2,.43,d,.06,1.13,.06,0x8b8b89)
    }
    if(wide>4){box(-1.8,.24,1.25,.53,.91,.49,0x36454a);box(-1.8,.73,1.25,.59,.14,.55,0x191c21)}
  }
  box(0,top,.47,w+.09,h+.07,.21,0x332e29)
  fascia(group,o,p(0,top,.581),yaw,w,h)
}
