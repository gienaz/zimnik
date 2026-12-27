import * as T from 'three'
import {artwork} from './workshop.js'

// Single DIN. Construction coordinates in millimetres from the top left of
// the trim ring. The lettering is silk-screened on individual control faces.
const X=x=>.366+(x-100)*.001,Y=y=>-.302-(y-30)*.001,Z=z=>-.612+z*.001
function print(c,s,x,y,size,color='#d9dade',stretch=1){
  c.save();c.translate(x,y);c.scale(stretch,1)
  c.textAlign='center';c.font='bold '+size+'px Arial';c.fillStyle=color;c.fillText(s,0,0);c.restore()
}
function fascia(){
  return artwork(1600,480,c=>{
    c.scale(8,8)
    const dim='#8a8d94'
    print(c,'SRC',20,13,3.4,'#edeef1',1.33);print(c,'⇢ OFF',20,16.8,2.8,dim,.9)
    print(c,'↲',20,47.5,3.5,dim);print(c,'BAND',20,51,2.9,dim,1.17)
    print(c,'◀◀',51,13.5,1.6);print(c,'▶▶',51,47,1.6)
    print(c,'DIMMER',70.8,48.7,1.7,dim,.81);print(c,'↔',67.3,50.3,2,dim)
    print(c,'MIXTRAX',181.3,11.4,2.2,'#979797',1.07)
    print(c,'DISP',179.7,47.3,2,'#dfe0dd')
    for(const [i,x] of [93,104,119,130,145,156].entries())print(c,i+1,x,47.5,3.3,'#fbf9ef',1.17)
    c.strokeStyle='#64666c';c.lineWidth=.25
    for(const d of [-1,1]){
      c.beginPath();c.moveTo(58,30+d*10);c.lineTo(55,30+d*15);c.stroke()
      c.beginPath();c.moveTo(54,30+d*15.5);c.lineTo(55.6,30+d*15);c.lineTo(54.7,30+d*13.5);c.fillStyle='#64666c';c.fill()
    }
    // Curved, joined strokes on the chrome nameplate.
    c.save();c.transform(1.15,0,-.18,.8,105,7.4)
    c.beginPath()
    c.moveTo(.5,5);c.lineTo(.5,2.7);c.bezierCurveTo(.5,-.4,5,-.2,4.8,2)
    c.bezierCurveTo(4.7,3,3.6,3.6,2.4,3.1)
    c.moveTo(6.1,1.85);c.lineTo(6.1,5)
    c.moveTo(11.25,3.42);c.ellipse(9.36,3.42,1.89,1.48,0,0,Math.PI*2)
    c.moveTo(12.6,5);c.lineTo(12.6,3.4);c.bezierCurveTo(12.6,1.44,16,1.44,16,3.4);c.lineTo(16,5)
    for(const x of [17.5,22.3]){
      c.moveTo(x+3.35,4.48);c.bezierCurveTo(x-.5,6.1,x-1,2.1,x+1.63,1.96)
      c.bezierCurveTo(x+2.86,1.9,x+3.35,2.4,x+3.35,3.29);c.lineTo(x+.63,3.29)
    }
    c.moveTo(27.1,5);c.lineTo(27.1,3.5);c.quadraticCurveTo(27.2,1.87,29.29,2.05)
    c.strokeStyle='#f7f2f5';c.lineWidth=.94;c.stroke();c.restore()
    const shine=c.createLinearGradient(24,1,36,59)
    for(const [t,a] of [[0,.33],[.22,.07],[.45,.02],[.46,0],[.78,0],[1,.11]])shine.addColorStop(t,'rgba(194,212,247,'+a+')')
    c.beginPath();c.roundRect(11.8,6.6,179.8,45.6,2.5);c.fillStyle=shine;c.fill()
  })
}
function machined(){
  return artwork(384,384,(c,w,h)=>{
    c.translate(w/2,h/2)
    const finish=c.createConicGradient(.08,0,0)
    for(const [s,col] of [[0,'#4f5259'],[.064,'#919291'],[.078,'#c3cece'],[.123,'#63656e'],[.19,'#484b52'],[.237,'#90939c'],[.239,'#b7c4d3'],[.266,'#bbc8d8'],[.282,'#70777f'],[.421,'#484a4f'],[.5,'#55585e'],[.625,'#808492'],[.642,'#e2f3ff'],[.677,'#a2b0b9'],[.725,'#585860'],[.75,'#cad4d9'],[.78,'#79818a'],[.94,'#78767a'],[1,'#4f5259']])finish.addColorStop(s,col)
    c.fillStyle=finish;c.beginPath();c.arc(0,0,191,0,Math.PI*2);c.fill()
    for(let i=1;i<191;i+=2){
      c.strokeStyle='rgba(12,10,14,'+(.12+.045*Math.sin(i*7))+')'
      c.beginPath();c.arc(0,0,i,0,Math.PI*2);c.stroke()
    }
  })
}
function keycaps(){
  return artwork(1440,128,c=>{
    c.scale(12,12);c.translate(-70,-45)
    for(const [letter,x] of [['MIX',77.5],['︿',93],['﹀',104],['S.Rtrv',119],['▶ Ⅱ',130],['⤨',145],['↻',156],['◀▶',179.7]]){
      print(c,letter,x,51.88,letter.length>1?2.15:2.94,'#161718',1.07)
    }
  })
}

// Fluorescent matrix behind smoked acrylic. The phosphor raster is static.
// Only text motion changes the small LCD texture, at most 12 times/second.
function display(tools){
  const map=artwork(768,176,()=>{}),c=map.image.getContext('2d')
  const face=tools.label(map,X(131),Y(28),Z(11.65),.115,.0275)
  const glass=c.createLinearGradient(20,0,42,176)
  for(const [p,k] of [[0,'#29232b'],[.2,'#221f25'],[.58,'#0f0f12'],[.69,'#141418'],[.7,'#0b0c0e'],[1,'#1b1b1f']])glass.addColorStop(p,k)
  const ink=document.createElement('canvas');ink.width=768;ink.height=176
  const ctx=ink.getContext('2d')
  const grid=new Path2D()
  for(let i=0;i<=78;i++)for(let j=0;j<14;j++){
    const x=i*10-j*1.65,y=12+j*11
    grid.moveTo(x,y);grid.lineTo(x+8.55,y);grid.lineTo(x+7.17,y+9.6);grid.lineTo(x-1.38,y+9.6);grid.closePath()
  }
  let last='',step=-1
  return view=>{
    const s=view.stereo
    const bt=!!s?.active
    const seconds=bt?Math.max(0,s.elapsed||0):0
    const text=bt?(seconds<2?'Bluetooth':s.title?.trim()||'BT AUDIO'):'103.5'
    const track=Math.min(seconds-2,s?.trackTime??seconds)
    const tick=bt?Math.max(0,Math.floor((track-.75)*12)):0
    face.color.setScalar(view.inspect?1:.59)
    const key=Number(bt)+text
    if(last===key&&step===tick)return
    last=key;step=tick
    c.fillStyle=glass;c.fillRect(0,0,768,176)
    ctx.clearRect(0,0,768,176)
    ctx.save()
    ctx.transform(1,0,-.115,1,17,0)
    ctx.font='bold 112px Consolas, monospace'
    ctx.fillStyle='#f5fcff'
    const length=ctx.measureText(text).width,period=length+171
    if(!bt){
      print(ctx,'103.5',363,144,123,'#f5fcff',1.1)
      print(c,'MHz',665,136,35);print(c,'FM 1',93,131,34)
    }else if(seconds<2||length<700&&!tick){
      ctx.fillText(text,(742-length)*.5,140)
    }else{
      const x=(length<700?(742-length)*.5:16)-(tick*7)%period
      for(let at=x;at<753;at+=period)ctx.fillText(text,at,140)
    }
    ctx.restore()
    ctx.globalCompositeOperation='destination-in'
    ctx.fill(grid);ctx.globalCompositeOperation='source-over'
    c.save();c.beginPath();c.rect(11,43,746,118);c.clip()
    c.shadowColor='rgba(182,217,255,.53)';c.shadowBlur=5;c.drawImage(ink,0,0);c.restore()
    print(c,bt?'BT AUDIO':'STEREO',96,32,21,'#d5dce0')
    print(c,bt?'S.Rtrv   ►   ST':'FM   •   P 1',619,32,20,'#cad1d8')
    for(let i=0;i<14;i++){
      const bars=bt?1+Math.floor((1+Math.sin(tick*.36+i*1.65))*1.45):2
      c.fillStyle='#d4dbdf'
      for(let j=0;j<bars;j++)c.fillRect(210+i*16-j*1.5,28-j*7,13,5)
    }
    map.needsUpdate=true
  }
}
export function makeRadio(tools){
  const {pad,lathe,label,m,add}=tools
  function block(mat,x,y,z,w,h,d,r){
    pad(mat,X(x),Y(y),Z(z),w*.001,h*.001,d*.001,r*.001)
  }
  function key(mat,path,depth,start,bevel=.00045){
    const shape=new T.Shape()
    for(const [i,[x,y]] of path.entries())shape[i?'lineTo':'moveTo'](X(x),Y(y))
    shape.closePath()
    add(mat,new T.ExtrudeGeometry(shape,{depth:depth*.001,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel}),0,0,Z(start))
  }
  function dial(mat,x,y,z,profile){
    lathe(mat,profile.map(([r,h])=>[r*.001,h*.001]),X(x),Y(y),Z(z))
  }
  block(m.void,100,30,-8,216,78,31,7)
  block(m.black,100,30,4,204,63,11,3)
  block(m.void,101.5,30,7,189,56,8,4)
  block(m.black,101.5,30,9,181,47,4.6,2)
  block(m.void,131,28,11.22,116,28.5,.55,.27)
  const screen=display(tools)
  const marks=label(fascia(),X(100),Y(30),Z(11.55),.2,.06)
  // Silver base moulding, separate stepped memory keys and return/search buttons.
  key(m.metal,[[13,53.2],[190,53.2],[189,54.8],[14,55.2]],1.8,10)
  const legends=label(keycaps(),X(130),Y(50.33),Z(13.87),.12,.01066)
  for(const center of [77.5,93,104,119,130,145,156,179.7]){
    key(m.metal,[[center-4.4,49.1],[center+4.93,49.1],[center+4.25,52.65],[center-4.98,52.65]],1.75,11.55,.00033)
  }
  for(const y of [11.5,47.6]){
    dial(m.void,60,y,10.6,[[0,0],[4.7,0],[4.7,1],[0,1]])
    dial(m.black,60,y,11,[[0,0],[4.2,0],[4.2,1.4],[3.8,1.65],[0,1.65]])
  }
  const symbols=artwork(320,320,c=>{
    c.strokeStyle='#969899';c.lineWidth=4
    c.beginPath();c.arc(282,44,10,0,2*Math.PI);c.moveTo(289,51);c.lineTo(297,60);c.stroke()
    print(c,'↩',282,292,38,'#969899')
    print(c,'APP',34,171,23,'#131518')
  })
  const legends2=label(symbols,X(39),Y(29.5),Z(13.71),.055,.05)
  key(m.metal,[[12,22],[24,21],[22,30],[24,38],[12,38.4]],1.7,11.4)
  dial(m.void,39.8,29.8,11.6,[[0,0],[18,0],[17.9,1.8],[16,2.2],[0,2.2]])
  dial(m.chrome,39.8,29.8,12.3,[[12,0],[17,0],[16.85,1.52],[16,2.2],[15.4,2.2],[14.5,1.2],[12,.2]])
  key(m.metal,[[30.8,7.4],[34.4,7.4],[40.7,14.4],[34.3,15.6]],3.2,11.3)
  dial(m.black,39.8,29.8,13,[[0,0],[14.9,0],[14.85,3],[14.5,5],[13.9,5.4],[13.9,7],[0,7]])
  dial(m.chrome,39.8,29.8,19.85,[[0,0],[14.1,0],[14,.7],[13.6,1.14],[0,1.14]])
  const knob=label(machined(),X(39.8),Y(29.8),Z(21.08),.0269,.0269)
  return view=>{
    const light=view.light||0
    marks.color.setScalar(view.inspect?.93:.055+.12*light)
    knob.color.setScalar(view.inspect?1:.004+.022*light)
    legends.color.setScalar(view.inspect?.95:.09)
    legends2.color.copy(legends.color)
    screen(view)
  }
}
