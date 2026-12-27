import * as T from 'three'
import {artwork} from './workshop.js'

export function upholstery({m,pad,cable,lathe,surface,material}){
  // Pressed metal back of the short cab, covered by the dark interior pad.
  pad(m.lining,.365,.004,.352,1.04,.355,.03,.013)
  pad(m.lining,.365,-.5,.331,1.52,.744,.066,.026)
  pad(m.lining,.365,.142,.331,1.404,.062,.066,.018)
  for(const dir of [-1,1]){
    pad(m.lining,.365+dir*.599,0,.331,.33,.315,.066,.014)
    const x=.365+dir*.711
    // Heat welded ribs and seam lines of the door cards.
    surface(m.lip,32,3,(u,v)=>{
      const z=-.87+1.06*u
      const y=-.74+v*.462
      const pleat=.005*Math.sin(16*Math.PI*u)**4*Math.sin(Math.PI*v)**2
      return [x-dir*(.009+pleat),y,z]
    },4,1.9)
    for(const y of [-.683,-.358,-.332,-.289]) cable(m.matte,.003,[[x-dir*.019,y,-.893],[x-dir*.019,y,-.285],[x-dir*.019,y,.187]])
    cable(m.metal,.004,[[x-dir*.017,-.282,-.914],[x-dir*.019,-.282,-.26],[x-dir*.016,-.282,.21]])
    const h=x-dir*.028
    lathe(m.chrome,[[0,0],[.03,0],[.032,.005],[.027,.011],[.016,.014],[0,.014]],h,-.396,-.519,0,0,dir*Math.PI/2)
    cable(m.metal,.009,[[h,-.396,-.519],[h-dir*.019,-.395,-.515],[h-dir*.033,-.424,-.465],[h-dir*.037,-.446,-.439]])
    lathe(m.wood,[[0,0],[.016,.001],[.019,.01],[.018,.027],[.013,.034],[0,.036]],h-dir*.034,-.446,-.439,0,0,dir*Math.PI/2)
    cable(m.wood,.018,[[h,-.457,-.32],[h-dir*.051,-.451,-.32],[h-dir*.068,-.45,-.268],[h-dir*.062,-.461,-.129],[h,-.492,-.067]])
    // Slim divider, front quarter window latch and felt seal.
    cable(m.matte,.009,[[x,-.21,-.646],[x,.031,-.636],[x,.166,-.616]])
    cable(m.chrome,.003,[[x-dir*.01,-.21,-.646],[x-dir*.01,.031,-.636],[x-dir*.01,.166,-.616]])
    pad(m.black,x-dir*.016,-.161,-.657,.036,.023,.065,.008,.16)
  }
  for(const y of [-.13,.125]) cable(m.matte,.011,[[-.07,y,.302],[.365,y,.298],[.8,y,.302]])
  for(const x of [-.07,.8]) cable(m.matte,.011,[[x,-.13,.302],[x,0,.298],[x,.13,.302]])
  // Recess the footwell around the front wheel tubs below the dashboard.
  pad(m.matte,.365,-.39,-1.041,1.505,.27,.11,.024)
  pad(m.matte,.365,-.763,-1.041,.966,.49,.11,.024)
  pad(m.lining,.365,-.92,-.239,1.489,.098,1.104,.03)
  pad(m.lining,.365,-.92,-.932,.964,.098,.367,.03)
  for(const dir of [-1,1]) {
    pad(m.matte,.365+dir*.718,-.805,-.217,.066,.325,1.147,.012)
    const x=.365+dir*.316
    pad(m.matte,x,-.866,-.569,.49,.028,.455,.012)
    for(let i=-14;i<=14;i++)pad(m.lip,x+i*.016,-.851,-.576,.009,.005,.423,.002)
  }
  pad(m.lip,.365,-.895,-.415,.237,.225,1.29,.061)
  for(const x of [.21,.515])pad(m.matte,x,-.727,-.264,.064,.329,.864,.023)
  for(const x of [-.109,.031,.157]){
    const z=x>.1?-.921:-.84
    cable(m.matte,.009,[[x,-.468,-.896],[x,-.643,z],[x,-.738,z+.106]])
    pad(m.matte,x,-.745,z+.128,.068,.088,.016,.008,-.39)
    for(let i=-3;i<=3;i++) pad(m.lip,x,-.745+i*.009,z+.139-i*.0037,.06,.003,.005,.001,-.39)
  }
  // woven orange, black and ecru seat blanket shown in the supplied cabin photograph
  const rug=artwork(512,512,(c,w,h)=>{
    c.fillStyle='#aa5532';c.fillRect(0,0,w,h)
    for(let j=-1;j<=3;j++)for(let i=-1;i<=3;i++){
      c.save();c.translate(i*256,j*256);c.rotate(.7854)
      for(const [r,col] of [[106,'#2a1d1c'],[90,'#ead9af'],[72,'#352727'],[60,'#9b4927'],[42,'#d99a64'],[26,'#392a28']]){
        c.fillStyle=col;c.fillRect(-r/2,-r/2,r,r)
      }
      c.restore()
    }
    for(let i=0;i<w;i+=3){
      c.fillStyle='rgba(255,242,215,.14)';c.fillRect(0,i,w,1.5)
      c.fillStyle='rgba(18,10,3,.22)';c.fillRect(i,0,1.5,h)
    }
  })
  rug.wrapS=rug.wrapT=T.RepeatWrapping
  const blanket=material(0xd8c5a4,.95,0,rug,.00073)
  for(const x of [0,.719]){
    for(const back of [false,true]){
      const shape=(u,v,cover=0)=>{
        const t=u*2-1,bolster=.043*t**4 + .011*Math.cos(v*Math.PI*2)+.005*Math.sin(17*u+2*v)+cover
        return back?[x+.259*t,-.656+.672*v,.131+.105*v-bolster]:[x+.259*t,-.636+.034*v+bolster,.145-.535*v]
      }
      surface(m.fabric,9,5,shape,2,2)
      surface(blanket,9,6,(u,v)=>shape(.117+.771*u,v,.005+.0025*Math.sin(v*9+u*58)),1.36,back?2:1.55)
      for(const edge of [0,1,.11,.89]) cable(m.wood,.003,Array.from({length:6},(_,i)=>shape(edge,i/5,.003)))
      for(const side of [0,1]){
        surface(m.fabric,2,5,(u,v)=>{
          const [sx,y,z]=shape(side,v)
          return [sx+(side-.5)*Math.sin(Math.PI*u)*.031,y-(back?0:.144)*u,z+(back?.118:0)*u]
        },.45,2)
      }
      surface(m.fabric,9,2,(u,v)=>{
        const [sx,y,z]=shape(u,1)
        return [sx,y-(back?0:.144)*v+.017*Math.sin(Math.PI*v),z+(back?.118:0)*v]
      },1.7,.45)
    }
  }
}

export function interiorLight(scene){
  // Diffuse sky and long soft windows in a low-resolution reflection probe.
  const w=256,h=128,data=new Uint8Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=y/h,u=x/w
    const window=v>.446&&v<.67&&(u<.15||u>.85||Math.abs(u-.5)<.125||Math.abs(u-.25)<.096||Math.abs(u-.75)<.06)
    const strip=Math.abs(v-.646)<.011||Math.abs(v-.45)<.009
    const level=window?(strip?255:138):v>.69?30:14
    data.set([level*.94,level*.98,level,255],(y*w+x)*4)
  }
  const probe=new T.DataTexture(data,w,h,T.RGBAFormat)
  probe.mapping=T.EquirectangularReflectionMapping
  probe.needsUpdate=true
  scene.environment=probe
  const sky=new T.HemisphereLight(0xe5eeff,0x94725b,.7)
  const sun=new T.DirectionalLight(0xffce93,1.1)
  scene.add(sky,sun,sun.target)
  const direction=new T.Vector3()
  return (root,view)=>{
    const inspect=view.inspect
    const outside=view.mode===3
    sky.intensity=outside?1.02:inspect?1.54:.006
    sky.color.setHex(outside?0xc2d9ff:0xe5eeff)
    sun.color.setHex(outside?0xffe0b8:0xfff3e0)
    sun.intensity=outside?1.52:inspect?2.34:0
    direction.set(-.86,.88,outside?-.33:.29).applyQuaternion(root.quaternion)
    sun.target.position.copy(root.position)
    sun.position.copy(root.position).add(direction)
  }
}
