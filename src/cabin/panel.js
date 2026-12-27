import * as T from 'three'
import {upperPad} from './upperPad.js'
import {makeRadio} from './stereo.js'
import {artwork} from './workshop.js'

export function panel(tools){
  const {m,surface,pad,cable,lathe}=tools
  const pi=Math.PI
  const smooth=x=>Math.min(1,Math.max(0,x))
  const rounded=x=>x*x*(3-2*x)
  // Full-width moulding, with a raised binnacle and a tapered lower crash pad.
  const deck=(x,z)=>-.163-(z+1.05)*.155-.015*((x-.365)/.78)**4
  const crest=x=>rounded(smooth((.266-Math.abs(x))/.062))
  const profile=(x,v)=>{
    const z=-1.087+.399*v-.038*((x-.365)/.78)**4
    const hump=crest(x)*(.13-.008*(x/.26)**2)*rounded(smooth(v*1.38))
    return [x,deck(x,z)+hump,z]
  }
  surface(m.vinyl,85,10,(u,v)=>profile(-.405+1.54*u,v),6,1.6)
  // The overhang rolls back underneath. Keep the aperture clear below it.
  surface(m.lip,85,4,(u,v)=>{
    const [x,y,z]=profile(-.405+1.54*u,1)
    const t=Math.PI*v
    return [x,y-.009*(1-Math.cos(t)),z+.009*Math.sin(t)]
  },6,.12)
  const surround=(width,height,y,z,r)=>{
    const p=[]
    for(let i=0;i<4;i++)for(let j=0;j<=5;j++){
      const a=(i+j/5)*pi/2
      p.push([(i===0||i===3?1:-1)*(width/2-r)+r*Math.cos(a),
        y+(i<2?1:-1)*(height/2-r)+r*Math.sin(a),z])
    }
    return p
  }
  const rim=surround(.424,.154,-.182,-.753,.019)
  const seat=surround(.398,.128,-.182,-.799,.012)
  const brow=surround(.443,.17,-.181,-.691,.022)
  function tunnel(a,b,mat){
    surface(mat,a.length,1,(u,v)=>{
      const idx=Math.round(u*a.length)%a.length
      return a[idx].map((n,k)=>n*(1-v)+b[idx][k]*v)
    },4,.5)
  }
  tunnel(seat,rim,m.matte);tunnel(rim,brow,m.lip)
  cable(m.black,.0045,brow,true)
  cable(m.bright,.00165,rim,true)
  pad(m.void,0,-.184,-.817,.422,.156,.026,.009)
  for(const dir of [-1,1]){
    surface(m.vinyl,4,4,(u,v)=>[dir*(.216+u*.047+.022*v),-.104-.148*v-.094*u,-.692-.013*u+.012*Math.sin(v*pi)],.28,.72)
  }
  // Lower roll with pressed flutes, of varying width and radius across the face.
  const yz=[[-.221,-.705],[-.245,-.683],[-.27,-.681],[-.286,-.664],[-.298,-.653],
    [-.328,-.648],[-.356,-.654],[-.372,-.678],[-.378,-.742],[-.39,-.86]]
  const fold=new T.CatmullRomCurve3(yz.map(([y,z])=>new T.Vector3(0,y,z)))
  const lower=(u,v)=>{
    const x=-.397+1.524*u, p=fold.getPoint(v)
    const flute=Math.pow(.5+.5*Math.cos((x-.51)*pi*2/.054),6)
    const strength=rounded(smooth((x-.46)*15))*rounded(smooth((v-.205)*9))*rounded(smooth((.83-v)*5))
    return [x,p.y-.015*((x-.365)/.765)**4,p.z-.011*strength*flute-.018*((x-.365)/.765)**4]
  }
  surface(m.vinyl,88,10,(u,v)=>lower(u<.2?u*2.78:.556+(u-.2)*.555,v),6,.92)
  cable(m.matte,.004,Array.from({length:39},(_,i)=>lower(i/38,.17)))
  pad(m.matte,.365,-.415,-.92,1.49,.286,.195,.047)
  pad(m.lip,.79,-.437,-.803,.54,.11,.083,.017)
  cable(m.bright,.0026,[[.551,-.408,-.756],[.78,-.409,-.749],[1.003,-.412,-.767]])
  upperPad(tools,deck)
  // Separate DIN radio inside the factory console, with turned aluminium dial.
  pad(m.lip,.366,-.38,-.716,.246,.263,.177,.022)
  const updateRadio=makeRadio(tools)
  for(const x of [.286,.445,-.265,-.15,.17]){
    const y=x>.21?-.384:-.308,z=x>.21?-.629:-.652
    lathe(m.metal,[[0,0],[.018,0],[.019,.003],[.018,.005],[.015,.0075],[.013,.007],[.011,.005],[0,.005]],x,y,z)
    lathe(m.black,[[0,0],[.013,0],[.012,.004],[0,.004]],x,y,z+.004)
    lathe(m.black,[[0,0],[.005,0],[.005,.014],[.014,.015],[.014,.018],[.013,.02],[.008,.021],[0,.022]],x,y,z+.006)
    lathe(m.wood,[[0,0],[.008,.0004],[.008,.002],[.006,.003],[0,.0035]],x,y,z+.025)
  }
  const heater=artwork(480,196,(c,w,h)=>{
    c.fillStyle='#100f10';c.fillRect(0,0,w,h)
    const metal=c.createLinearGradient(0,0,w,0)
    for(const [stop,col] of [[0,'#817566'],[.12,'#c9cbba'],[.28,'#625953'],[.73,'#514943'],[.95,'#aea190'],[1,'#524d44']])metal.addColorStop(stop,col)
    c.strokeStyle=metal;c.lineWidth=9;c.beginPath();c.roundRect(5,5,w-10,h-10,22);c.stroke()
    c.fillStyle='#908b83';c.font='bold 16px Arial';c.textAlign='center'
    c.fillText('В О З Д У Х',w*.5,29);c.fillText('О Т О П И Т Е Л Ь',w*.5,181)
    for(let i=0;i<=26;i++){
      c.fillStyle=i<7?'#518599':i>19?'#a1503f':'#afa994'
      c.fillRect(45+15*i,94,6,4+i*.31)
    }
  })
  pad(m.black,.366,-.388,-.627,.107,.046,.021,.005)
  tools.label(heater,.366,-.388,-.6161,.106,.044,0,0,0,.88,true)
  for(const y of [-.38,-.398]){
    pad(m.void,.366,y,-.615,.094,.005,.006,.002)
    const x=.367+(y+.39)*2.6
    pad(m.metal,x,y,-.604,.012,.002,.024,.0008)
    pad(m.black,x,y,-.595,.018,.009,.014,.0035)
    for(let i=-2;i<=2;i++)pad(m.lip,x+i*.0028,y,-.588,.001,.006,.0012,.0004)
  }
  pad(m.matte,.366,-.46,-.626,.172,.042,.021,.008)
  pad(m.lip,.366,-.45,-.613,.111,.008,.012,.004)
  pad(m.metal,.366,-.448,-.608,.107,.0016,.009,.0007)
  // Rubber gaiter with offset folds, leather-wrapped stem and ivory knob.
  const gaiter=new T.CatmullRomCurve3([[.094,0],[.086,.015],[.055,.029],[.069,.044],[.043,.059],[.051,.074],[.026,.091],[.032,.103],[.019,.129]].map(([x,y])=>new T.Vector3(x,y,0)))
  surface(m.matte,16,10,(u,v)=>{
    const {x:r,y}=gaiter.getPoint(v),a=u*pi*2
    return [.36+r*Math.sin(a),-.787+y,-.364+r*Math.cos(a)*1.12+v*.034]
  },1.9,.8)
  cable(m.black,.012,[[.36,-.72,-.36],[.358,-.621,-.317],[.355,-.505,-.28]])
  lathe(m.ivory,[[.012,0],[.016,.006],[.02,.039],[.03,.057],[.03,.067],[.023,.075],[0,.075]],.355,-.545,-.287,.17)
  lathe(m.wood,[[0,0],[.026,0],[.025,.007],[.019,.013],[0,.015]],.355,-.475,-.275,.17)
  return updateRadio
}
