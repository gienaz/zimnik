import * as T from 'three'
import {artwork} from './workshop.js'

// Tapered pressings on the dash share the same curved substrate. Profile pairs
// are horizontal inset and vertical height; the perimeter has quarter arc ends.
function moulding({add},deck){
  return (mat,x,z,w,d,r,profile,taper=0)=>{
    const n=20,pts=[],indices=[],uv=[]
    for(const [inset,high] of profile){
      for(let j=0;j<n;j++){
        const k=Math.floor(j/5),angle=(k+j%5/4)*Math.PI/2
        const R=Math.max(.0003,r-inset)
        const dx=(k===0||k===3?1:-1)*(w*.5-inset-R)+R*Math.cos(angle)
        const dz=(k<2?1:-1)*(d*.5-inset-R)+R*Math.sin(angle)
        const X=x+dx*(1+dz*taper/d),Z=z+dz
        const a=pts.length/3
        if(a>=n){
          const b=a+(j===n-1?1-n:1)
          indices.push(a-n,b-n,a,a,b-n,b)
        }
        pts.push(X,deck(X,Z)+high,Z);uv.push(X*4,Z*4)
      }
    }
    const center=pts.length/3
    pts.push(x,deck(x,z)+profile.at(-1)[1],z);uv.push(x*4,z*4)
    for(let i=0;i<n;i++)indices.push(center-n+i,center-n+(i+1)%n,center)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices);g.computeVertexNormals()
    add(mat,g,0,0,0,0,0,0,true)
  }
}

function sticker(){
  // Die-cut decal on the right corner of the lid in the supplied photograph.
  return artwork(320,280,c=>{
    c.lineJoin=c.lineCap='round'
    const milk='#f5f4f3',ink='#25232d',pink='#d282b2'
    function shape(path,color,outline=ink,w=3){
      const p=new Path2D(path)
      c.lineWidth=w;c.strokeStyle=outline;c.stroke(p);c.fillStyle=color;c.fill(p)
    }
    const hood='M65 107L48 25Q33 11 55 10Q67 10 66 26L131 58Q151 51 178 63L274 31Q288 14 296 30Q301 44 286 46L237 123Q252 173 196 188Q121 209 69 175Q35 141 65 107Z'
    const body='M100 170Q50 142 30 164Q15 172 31 190L48 203Q21 234 54 242Q78 253 102 239Q204 270 212 218Q215 189 194 168Z'
    shape(hood,ink,milk,18);shape(body,milk,milk,18)
    shape(body,milk);shape(hood,ink)
    shape('M142 86Q144 65 164 71Q187 74 178 94L172 100L171 106L149 103L150 98Z',pink)
    for(const x of [152,165]){
      c.beginPath();c.arc(x,86,4,0,Math.PI*2);c.fillStyle=ink;c.fill()
    }
    shape('M143 123Q122 96 85 112Q43 131 75 165Q118 199 193 174Q238 148 202 125Q170 107 143 123Z',milk)
    c.lineWidth=5;c.strokeStyle=ink
    c.stroke(new Path2D('M96 141L115 148L95 152M181 146Q172 143 164 153M121 166Q136 172 145 164'))
    c.fillStyle=pink;c.beginPath();c.ellipse(136,152,7,5,0,0,2*Math.PI);c.fill()
    shape('M149 213Q142 183 168 181Q194 177 184 209Q169 234 149 213Z',milk)
    shape('M47 205Q81 195 91 208M54 214Q78 207 89 220M67 228L78 224',milk)
  })
}
function badge(){
  return artwork(1536,180,c=>{
    const g=c.createLinearGradient(0,34,0,157)
    for(const [s,col] of [[0,'#9b9c9f'],[.17,'#fcffff'],[.45,'#d8dae0'],[.49,'#777b80'],[.61,'#cdd1d4'],[.89,'#f2f7fc'],[1,'#515359']])g.addColorStop(s,col)
    function stamp(text,x,y,size,width){
      c.save();c.translate(x,y);c.font='bold '+size+'px Arial'
      c.transform(width/c.measureText(text).width,0,-.25,1,0,0)
      c.lineJoin='round';c.lineWidth=3;c.strokeStyle='#525259'
      c.fillStyle='#272a2c';c.fillText(text,2,10)
      c.strokeText(text,0,0);c.fillStyle=g;c.fillText(text,0,0)
      c.restore()
    }
    stamp('MOSKVICH',24,136,104,960);stamp('1.5',1051,151,166,412)
  })
}
function weave(){
  return artwork(512,256,(c,w,h)=>{
    c.beginPath();c.roundRect(0,0,w,h,84);c.clip()
    c.fillStyle='#2b292e';c.fillRect(0,0,w,h)
    c.fillStyle='#888582'
    for(let y=0;y<h;y+=6)for(let x=107;x<w;x+=6)c.fillRect(x+(y%12?2:0),y,3,3)
    c.fillStyle='#0b0c11';c.fillRect(99,0,4,h)
    c.fillStyle='#67626b';c.fillRect(103,0,2,h)
    c.strokeStyle='#575353';c.lineWidth=12;c.stroke()
  })
}
export function upperPad(tools,deck){
  const {m,surface,pad,cable,lathe,label}=tools
  const mould=moulding(tools,deck),tilt=Math.atan(.155),topAngle=-Math.PI/2+tilt
  const foot=(mat,x,z,w,d,h,r,step,rx=tilt)=>pad(mat,x,deck(x,z)+step-h*.5,z,w,h,d,r,rx)
  // Reversed inspection ticket seen through the lower passenger corner.
  const permit=artwork(336,356,c=>{
    const grad=c.createLinearGradient(0,0,30,358)
    grad.addColorStop(0,'#bad8e0');grad.addColorStop(.35,'#aed8dd');grad.addColorStop(1,'#72bdd2')
    c.fillStyle=grad;c.fillRect(0,0,336,356)
    c.translate(168,182)
    for(let i=0;i<57;i++){
      c.strokeStyle='#28627b31';c.lineWidth=1.5
      c.beginPath();c.ellipse(0,0,93,222,i*.075,0,Math.PI*2);c.stroke()
    }
    c.strokeStyle='#106784';c.lineWidth=7;c.strokeRect(-150,-163,300,309)
    c.scale(-1,1);c.fillStyle='#14688a';c.font='bold 109px Arial';c.textAlign='center';c.fillText('13',0,40)
    c.fillStyle='#eeebd6';c.fillRect(-156,88,311,53)
    c.fillStyle='#3790b7';c.fillRect(-156,114,311,21)
    c.fillStyle='#a93447';c.fillRect(-156,135,311,13)
  })
  label(permit,.984,-.083,-.972,.08,.084,.847,0,.02,.81,true)
  // Dash-to-glass packing strip and two narrow defroster slits.
  for(const [r,offset,mat] of [[.009,-1.061,m.matte],[.0035,-1.045,m.lip]]){
    const path=[]
    for(let j=0;j<=14;j++){
      const x=j/14*1.46-.36,z=offset-.027*((x-.365)/.73)**4
      path.push([x,deck(x,z)+r*.33,z])
    }
    cable(mat,r,path)
  }
  for(const x of [.29,.75]){
    mould(m.void,x,-1.028,.359,.014,.006,[[0,0],[.001,.0018]])
    for(let i=-6;i<=6;i++)foot(m.lip,x+i*.026,-1.028,.0021,.017,.003,.0008,.0026)
  }
  for(const x of [.264,1.032]){
    const z=-.975
    lathe(m.black,[[0,0],[.016,0],[.014,.0023],[.011,.0028],[0,.0028]],x,deck(x,z),z,tilt)
  }
  // The glovebox lid overhangs the front lip; its seam disappears into a
  // radiused return at the windscreen. Woven mat with a smooth thumb area.
  mould(m.void,.738,-.848,.510,.337,.048,[[0,-.018],[0,.0015],[.003,.0023]],.11)
  mould(m.vinyl,.738,-.848,.505,.333,.046,[[.001,-.015],[0,-.002],[.001,.003],[.004,.0055],[.009,.006]],.11)
  const rim=[[.002,.005],[0,.006],[.001,.008],[.004,.009]]
  mould(m.black,.64,-.855,.184,.114,.041,rim)
  label(weave(),.64,deck(.64,-.855)+.010,-.855,.179,.111,topAngle,0,0,.69,true)
  label(sticker(),.938,deck(.938,-.750)+.009,-.750,.087,.084,topAngle,-.235,-.025,.81,true)

  // Pressed steel cover, rolled over into the two banks of parallel louvres.
  mould(m.void,.375,-.857,.192,.266,.021,[[0,-.002],[0,.002],[.003,.003]])
  mould(m.blue,.375,-.857,.188,.262,.019,[[0,.001],[.0005,.003],[.002,.005],[.004,.006]])
  for(const x of [.33,.42]){
    for(let j=0;j<21;j++){
      const z=-.973+j*.0113
      const w=.078-.004*Math.pow((j-10)/10,6)
      surface(m.void,1,1,(u,v)=>{
        const X=x+(u-.5)*w,Z=z+(v-.5)*.004+.003
        return [X,deck(X,Z)+.007,Z]
      })
      // Each slat curls down at its ends and casts a narrow shadow on the slot.
      surface(m.blue,4,2,(u,v)=>{
        const X=x+(u-.5)*(w+.004),Z=z-.0049+v*.0064
        const curl=1-Math.pow(2*u-1,12)
        return [X,deck(X,Z)+.0059+curl*(.0021*Math.sin(1.58*v)+.0006),Z]
      },.39,.04)
    }
  }
  const screwZ=-.734,screwY=deck(.375,screwZ)+.006
  lathe(m.chrome,[[0,0],[.005,0],[.0045,.0025],[.003,.003],[0,.003]],.375,screwY,screwZ,tilt)
  for(const ry of [.7,.7+Math.PI/2])pad(m.void,.375,screwY+.0032,screwZ,.005,.0005,.001,.0002,tilt,ry)
  // Two spare blade fuses lying over the passenger-side grille.
  for(const [x,z,mat] of [[.431,-.883,m.red],[.425,-.86,m.ivory]]){
    foot(mat,x,z,.018,.014,.005,.001,.015)
    foot(mat,x,z-.006,.020,.003,.006,.0008,.016)
    for(const a of [-1,1]){
      foot(m.metal,x+a*.005,z+.01,.004,.008,.0011,.0004,.013)
      foot(m.metal,x+a*.005,z,.002,.008,.0006,.0002,.0155)
    }
  }
  // Low enamel plinth. The top edge leans back against the glass.
  const bx=.572,bz=-1.003,by=deck(bx,bz)
  pad(m.black,bx,by+.013,bz,.281,.028,.009,.0025,-1.04)
  label(badge(),bx,by+.0178,bz+.003,.276,.027,-1.04,0,0,.96,true)
}
