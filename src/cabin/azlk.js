import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// All the modelling dimensions below are millimetres relative to the steering shaft.
const {PI, sin, cos, abs, min, max, pow, floor, sqrt} = Math
const tau = 2*PI
const V = (x,y,z)=>new T.Vector3(x,y,z)
const clamp = x=>min(1,max(0,x))
const ink = hex=>new T.Color(hex)

// Continuous, wrapping, fine pebble grain. Its albedo, micro-normals and roughness
// share a height field so a reflection breaks at the edges of the vinyl cells.
function grain(){
  const N=256, len=N*N, height=new Float32Array(len)
  const surface=new Uint8Array(len*4), normal=new Uint8Array(len*4), color=new Uint8Array(len*4)
  let seed=17822
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const M=55, sites=Array.from({length:M*M},()=>[rand(),rand(),rand()])
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    const u=x*M/N, v=y*M/N
    let near=8, second=8, tint=0
    for(let i=floor(u)-1;i<=floor(u)+1;i++) for(let j=floor(v)-1;j<=floor(v)+1;j++){
      const [a,b,c]=sites[((j+M)%M)*M+(i+M)%M]
      const d=(i+a-u)**2+(j+b-v)**2
      if(d<near){second=near;near=d;tint=c}
      else second=min(second,d)
    }
    const p=y*N+x, noise=rand()
    const h=sqrt(clamp((sqrt(second)-sqrt(near))*2.3))*.67+noise*.20+tint*.13
    height[p]=h
    const shade=min(255,161+74*h+24*rand())
    color.set([shade,shade,shade,255],4*p)
    surface.set([255,250-66*h,255,255],4*p)
  }
  const get=(x,y)=>height[((y+N)%N)*N+((x+N)%N)]
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){
    const a=get(x-1,y)-get(x+1,y),b=get(x,y-1)-get(x,y+1)
    const k=127/sqrt(1+a*a+b*b)
    normal.set([128+a*k,128+b*k,128+k,255],4*(y*N+x))
  }
  const tex=data=>{
    const t=new T.DataTexture(data,N,N,T.RGBAFormat)
    t.generateMipmaps=true
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.minFilter=T.LinearMipmapLinearFilter
    t.magFilter=T.LinearFilter
    t.anisotropy=2
    t.needsUpdate=true
    return t
  }
  return {map:tex(color),normalMap:tex(normal),roughnessMap:tex(surface)}
}

// Structured surfaces with duplicate UVs at the back seam. All visible pieces sharing
// a material and a pivot are packed together after modelling.
function sheet(m,n,fn,flip=false){
  const xyz=[], rgb=[], uv=[], indices=[]
  for(let j=0;j<=n;j++) for(let i=0;i<=m;i++){
    const [x,y,z,c,u,v]=fn(i/m,j/n,i,j)
    xyz.push(x,y,z); rgb.push(c.r,c.g,c.b); uv.push(u,v)
    if(i<m&&j<n){
      const a=j*(m+1)+i,b=a+1,d=a+m+1,e=d+1
      if(flip) indices.push(a,d,b,b,d,e)
      else indices.push(a,b,d,b,e,d)
    }
  }
  const geo=new T.BufferGeometry()
  for(const [name,arr,size] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])
    geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function bundle(group){
  const parts=new Map()
  function add(mat,geo,c){
    if(!geo.attributes.color){
      const a=new Float32Array(3*geo.attributes.position.count)
      const base=ink(c)
      for(let i=0;i<a.length;i+=3) base.toArray(a,i)
      geo.setAttribute('color',new T.BufferAttribute(a,3))
    }
    if(!geo.index) geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i))
    if(!parts.has(mat)) parts.set(mat,[])
    parts.get(mat).push(geo)
  }
  function finish(){
    for(const [mat,shapes] of parts) {
      const mesh=new T.Mesh(mergeGeometries(shapes),mat)
      mesh.name=mat.name
      group.add(mesh)
    }
    parts.clear()
  }
  return {add,finish}
}

function cord(points,r,n=8,sides=6){
  const path=new T.CatmullRomCurve3(points.map(a=>V(...a)))
  return new T.TubeGeometry(path,n,r,sides,false)
}
function turned(profile,origin,axis=[0,0,1],steps=12){
  const g=new T.LatheGeometry(profile.map(([r,z])=>new T.Vector2(r,z)),steps)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),V(...axis).normalize()))
  return g.translate(...origin)
}

function outerRim(add,mat){
  const base=ink(0x393735),tan=ink(0xffb442),polish=ink(0xffce6f)
  // Angle a around the shaft, b around the grip. Subtle finger scallops moulded
  // into the reverse and asymmetric swelling where the spokes meet the rim.
  function point(a,b,extra=0){
    const roots=pow(max(0,1-abs(sin(a)+.26)*3.2),3)
    const grooves=pow(max(0,-sin(b)),3)*(.85*sin(a*46)+.23*sin(a*92))
    const r=190+(15.1+roots*2.9+extra+grooves)*cos(b)
    return [r*cos(a),r*sin(a),(.8*roots+16.1+extra+grooves)*sin(b)]
  }
  add(mat.skin,sheet(100,12,(u,v)=>{
    const a=tau*u,b=tau*v
    const wear=pow(abs(cos(a)),8)*(.5+.5*sin(122*a)*cos(16*b))
    const seam=1-.58*pow(max(0,cos(b-2.59)),320)
    const c=base.clone().multiplyScalar((1+wear*.84+.12*cos(5*a)+.06*sin(14*a))*seam)
    return [...point(a,b),c,u*18,v*1.5]
  }))
  // Abrasion is confined to the thumb pads; tiny irregular exposed flecks sit
  // flush with the grip, rather than floating in a camera-space texture.
  let seed=906
  const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const side of [0,PI]){
    for(let i=0;i<22;i++){
      const a=side+(i<14?.31:-.42)+.29*(next()+next()-1)
      const b=1.12+1.11*next()
      const len=.004+.029*next()**3, width=.018+.083*next()**2
      const slope=(next()-.5)*.15
      const c=ink(next()>.32?0x837966:0x282623)
      add(mat.skin,sheet(2,1,(u,v)=>{
        const da=u*len, db=width*(v-.5)*(.14+sin(PI*u))+slope*(u-.5)
        return [...point(a+da,b+db,.048),c,u*.04,v*.02]
      }))
    }
  }
  for(let side of [0,PI]){
    const a0=side+.595, sweep=PI-1.19
    function wrap(u,v,offset=0) {
      const b=-1.33+v*3.055
      const edge=min(1, min(v,1-v)*9)
      const a=a0+sweep*u+(.021*(1-edge)**2+.0021*sin(6*b))*(1-2*u)
      const crimp=pow(abs(cos(PI*u*7)),28)
      const roll=min(1,min(u,1-u)*100,edge)
      const radius=.35+1.24*roll+.15*sin(55*a+1.2*b)-crimp*.49
      return point(a,b,radius+offset)
    }
    add(mat.honey,sheet(42,7,(u,v)=>{
      const c=tan.clone().lerp(polish,.51+.26*cos(19*u)+.22*sin(27*v+11*u))
      const sewn=pow(abs(cos(PI*u*7)),50)
      const end=clamp(min(u,1-u)*85)
      c.multiplyScalar((.53+.47*end)*(1-.58*sewn)*(.72+.28*sin(v*PI)))
      return [...wrap(u,v),c,u*5.6,v*.82]
    }))
    // Raised edge binding, pale cross-stitches and the seven joined leather panels.
    for(const v of [.019,.975]){
      add(mat.skin,cord(Array.from({length:33},(_,i)=>wrap(i/32,v,.08)),.75,32,3),0x9d6834)
      for(let i=0;i<53;i++){
        const u=i/53
        add(mat.thread,cord([wrap(u,v,.56),wrap(u+.007,v,.88),wrap(u+.013,v,.55)],.38,1,3),0xffde93)
      }
    }
    for(let j=0;j<=7;j++){
      const line=Array.from({length:12},(_,k)=>wrap(j/7,k/11,.18))
      add(mat.thread,cord(line,.59,7,3),j===0||j===7?0x5e4129:0x936133)
    }
  }
  // Interrupted saddle seam on the inside edge of the dark grip.
  for(let i=0;i<156;i++){
    const a=tau*i/156
    add(mat.thread,cord([point(a,2.52),point(a+.012,2.61,.44),point(a+.026,2.66)],.56,1,3),0x1e1d1a)
  }
}

function spokes(add,mat){
  const color=ink(0x3d3c39)
  for(const side of [-1,1]){
    // Vary the oval section continuously from the horn boss to the rim fillet.
    // The inset across the top face has its own bevel, part of the same moulding.
    const rows=[
      [65,28,-17,-35],[81,26,-23,-34],[94,24,-29,-31],[99,23,-31,-29],
      [104,22,-33,-26],[112,21,-36,-23],[129,20,-40,-17],[144,20,-43,-12],
      [155,21,-45,-9],[160,22,-46,-7],[164,23,-47,-6],[170,26,-48,-5],
      [175,30,-49,-4],[181,32,-49,-3]
    ]
    const cross=[
      [-1,-5],[-.99,2],[-.94,7],[-.78,9],[-.56,10],[-.50,10],[-.45,8],[-.39,7.8],
      [0,8.4],[.39,7.8],[.45,8],[.50,10],[.56,10],[.78,9],[.94,7],[.99,2],[1,-5],
      [.90,-10],[.72,-12],[0,-13],[-.72,-12],[-.90,-10],[-1,-5]
    ]
    add(mat.skin,sheet(rows.length-1,cross.length-1,(u,v,i,j)=>{
      const [x,r,y,z]=rows[i], [t,h]=cross[j]
      const inset=clamp(min(x-99,164-x)/6)*clamp((.50-abs(t))*25)*(h>0?1:0)
      const c=color.clone().multiplyScalar((.66+.34*sin(u*PI))*(1-inset*(abs(t)>.4?.58:.18)))
      return [x*side,y+r*t,z+h+(1-inset)*(h>0&&abs(t)<.5?1.9:0),c,u*1.8,v*1.6]
    },side<0))
  }
}

function horn(add,mat){
  const outline=new T.Shape()
  outline.moveTo(-99,17)
  outline.bezierCurveTo(-99,33,-91,41,-77,43)
  outline.bezierCurveTo(-25,50,25,50,77,43)
  outline.bezierCurveTo(91,41,99,33,99,17)
  outline.lineTo(98,-23)
  outline.bezierCurveTo(97,-39,91,-43,74,-44)
  outline.bezierCurveTo(22,-47,-22,-47,-74,-44)
  outline.bezierCurveTo(-91,-43,-97,-39,-98,-23)
  outline.closePath()
  const path=outline.getSpacedPoints(36)
  // Successive sections of the pressed cover. Recessed joint and radiused rolled lip.
  const steps=[
    [.03,-50,.45],[.62,-49,.5],[.89,-45,.58],[.97,-38,.70],[1,-29,.83],
    [1,-19,.95],[.997,-16,.86],[.971,-14,.45],[.966,-12,.31],[.988,-11,.62],
    [1,-8,.89],[1,-4,.96],[.986,0,1],[.956,3.2,1.01],[.90,4.6,1],
    [.80,5.75,1],[.67,6.8,1],[.54,7.5,1],[.38,8.1,1],[.25,8.35,1],[.13,8.48,1],[0,8.5,1]
  ]
  const color=ink(0x464440)
  add(mat.skin,sheet(path.length-1,steps.length-1,(u,v,i,j)=>{
    const {x,y}=path[i]
    const [r,z,light]=steps[j]
    const shade=light*(1-.29*Math.exp(-((x*r/39)**2)-((y*r+5)/10)**2))*
      (1+.064*sin(x*r*.072+y*r*.021)*cos(y*r*.134))
    return [x*r,y*r-2,z,color.clone().multiplyScalar(shade),x*r/67,y*r/67+z/139]
  },true))
  // Raised, chamfered Cyrillic block lettering, individual metal castings.
  const letters=[
    [[0,0],[0,11],[2,14],[12,14],[14,11],[14,0],[9.6,0],[9.6,4.5],[4.4,4.5],[4.4,0]],
    [[0,0],[0,3.5],[9.4,3.5],[9.4,5.4],[3.8,5.4],[3.8,8.6],[9.4,8.6],[9.4,10.5],[0,10.5],[0,14],[11.5,14],[14,11.6],[14,8.5],[12.5,7],[14,5.5],[14,2.4],[11.5,0]],
    [[0,0],[0,3.5],[1.5,3.5],[2.5,12],[4.5,14],[14,14],[14,0],[9.5,0],[9.5,10.6],[6.6,10.6],[5.6,2.5],[3.5,0]],
    [[0,0],[0,14],[4.4,14],[4.4,8.7],[6.8,8.7],[9.5,14],[14.2,14],[10.1,7.4],[14.4,0],[9.3,0],[6.7,5.2],[4.4,5.2],[4.4,0]]
  ]
  letters.forEach((pts,i)=>{
    const contours=new T.Shape(pts.map(([x,y])=>new T.Vector2(x,y)))
    if(i===0){
      const hole=new T.Path()
      hole.moveTo(4.4,7.6);hole.lineTo(9.6,7.6);hole.lineTo(9.6,10.5);hole.lineTo(4.4,10.5);hole.closePath()
      contours.holes.push(hole)
    }
    const g=new T.ExtrudeGeometry(contours,{depth:2.45,bevelSize:.41,bevelThickness:.49,bevelSegments:1})
    g.scale(1.12,1.12,1).translate(-36.1+18.9*i,-16.5,7.6)
    const pos=g.attributes.position, normals=g.attributes.normal
    const colors=new Float32Array(pos.count*3)
    const face=ink(0x848481), bevel=ink(0xbdb9af), flank=ink(0x333334)
    for(let k=0;k<pos.count;k++){
      const nz=normals.getZ(k)
      const dye=nz>.995?face:nz>.02?bevel:flank
      dye.clone().multiplyScalar(1+.21*sin(pos.getY(k)*.27+1.4)).toArray(colors,k*3)
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    add(mat.badge,g)
  })
}

function column(add,mat){
  // Dash end tapers into the clamp, indicator switch carrier and column gaiter.
  add(mat.skin,turned([[0,-277],[56,-277],[58,-257],[54,-246],[48,-169],[48,-146],
    [51,-141],[52,-132],[52,-116],[49,-112],[47,-108],[47,-101],[43,-98],[0,-98]],[0,0,0]),0x373734)
  add(mat.thread,turned([[45,-113],[51,-113],[51,-111],[45,-111]],[0,0,0]),0x131314)
  const boot=[[15,-100],[41,-100]]
  for(let i=0;i<5;i++){
    const t=i*9-98
    boot.push([42,t],[43,t+2],[43,t+4],[38,t+6],[38,t+8])
  }
  boot.push([37,-48],[0,-47])
  add(mat.thread,turned(boot,[0,0,0]),0x252527)
  for(const side of [-1,1]){
    // Two different column switches, with a flared end, moulding line and collar.
    const y=side===-1?29:18, z=side===-1?-115:-118
    const dir=V(side,.13,.165).normalize()
    const axis=dir.toArray(), origin=[side*107,y,z+12]
    add(mat.thread,cord([[36*side,14,-130],[53*side,16,-120],[side*79,y-4,z+7],origin,
      [side*117,y+1,z+14]],5.4,5,5),0x201f1b)
    add(mat.skin,turned([[4,0],[6.5,1],[7,4],[7.8,8],[8,22],[10,39],[10.4,49],
      [10,55],[9,56],[8,57],[6,58],[2,58.4],[0,58.4]],origin,axis,10),0x3b3938)
    for(let n=0;n<3;n++){
      const t=26+n*4.2, r=8.65+n*.45
      add(mat.thread,turned([[r-.9,t],[r+.44,t+.6],[r+.5,t+1.4],[r-.6,t+2]],origin,axis,8),0x1d1c1b)
    }
    add(mat.thread,turned([[9,43],[10.5,43],[10.6,44],[9,44]],origin,axis,10),0xbeb8a4)
    const symbols=side===-1
      ? [[[-3,0],[2,0]],[[0,2],[2,0],[0,-2]],[[-1,2],[-3,0],[-1,-2]]]
      : [[[-3,2],[0,2.8],[3,2],[2,-2],[-2,-2],[-3,2]],[[0,-2],[1,1]]]
    for(const segment of symbols){
      const pts=segment.map(([a,b])=>[origin[0]+(16+a)*side,origin[1]+b+2,origin[2]+10.25])
      add(mat.thread,cord(pts,.52,segment.length-1,3),0xe2dece)
    }
  }
}

function ignition(fixed,hanging,mat){
  const add=fixed.add
  add(mat.skin,turned([[0,-18],[23,-18],[23,-7],[22,1],[20,3],[0,3]],[0,0,0]),0x393834)
  add(mat.metal,turned([[0,2],[18,2],[18,4],[17.5,5.4],[16,6.5],[13,6.5],
    [12,5.2],[10.5,5.2],[10,6],[0,6]],[0,0,0]),0xc9bb9b)
  add(mat.metal,turned([[0,5],[9,5],[9.4,7],[8.6,8],[0,8]],[0,0,0]),0xa0a4a5)
  add(mat.metal,new T.BoxGeometry(2.5,7,17).rotateZ(-.35).translate(0,0,15),0xcabfa8)
  const bow=new T.Shape()
  bow.moveTo(-10,5);bow.lineTo(10,5);bow.quadraticCurveTo(14,4,13,-3)
  bow.lineTo(11,-15);bow.quadraticCurveTo(9,-19,0,-19)
  bow.quadraticCurveTo(-9,-19,-11,-15);bow.lineTo(-13,-3)
  bow.quadraticCurveTo(-14,4,-10,5)
  const hole=new T.Path()
  hole.absellipse(0,-13,4.4,2.4,0,tau,true)
  bow.holes.push(hole)
  const handle=new T.ExtrudeGeometry(bow,{depth:3,bevelSegments:1,bevelSize:1,bevelThickness:1,curveSegments:3})
  add(mat.thread,handle.rotateX(-.91).rotateZ(.095).translate(-1,0,22),0x201e1a)
  // Split ring carries two real key profiles. Their teeth and milled channels
  // catch different highlights when the bunch sways under braking.
  hanging.add(mat.metal,new T.TorusGeometry(11.7,1.13,4,12).rotateY(.54).translate(0,-10,0),0xe2dccc)
  const key=new T.Shape()
  key.moveTo(-10,-9);key.quadraticCurveTo(-10,0,0,0);key.quadraticCurveTo(10,0,10,-9)
  key.lineTo(9,-16);key.lineTo(4,-20);key.lineTo(4,-30);key.lineTo(2,-32)
  key.lineTo(4,-35);key.lineTo(1,-38);key.lineTo(3,-40);key.lineTo(2,-42)
  key.lineTo(4,-44);key.lineTo(4,-47);key.lineTo(-.4,-51);key.lineTo(-4,-49);key.lineTo(-4,-21);key.lineTo(-10,-16)
  const loop=new T.Path()
  loop.absarc(0,-6,3.2,0,tau,true)
  key.holes.push(loop)
  for(const i of [-1,1]){
    const c=i===1?0xdda948:0xbfc4c6
    const pose=g=>g.rotateY(-.61*i).rotateX(.21*i).rotateZ(i*.21).translate(i*3,-16,i*1.6)
    hanging.add(mat.metal,pose(new T.ExtrudeGeometry(key,{depth:1.7,bevelSize:.42,bevelThickness:.38,
      bevelSegments:1,curveSegments:3})),c)
    hanging.add(mat.metal,pose(cord([[-1.4,-21,2],[-1.4,-49,2]],.85,1,6)),c)
  }
}

export function createSteering(root){
  const maps=grain()
  const finish=(name,roughness,metalness,texture=0)=>new T.MeshStandardMaterial({
    name, vertexColors:true, roughness, metalness, fog:false,
    ...(texture ? {...maps,normalScale:new T.Vector2(texture,texture)} : {})
  })
  const mat={
    skin:finish('АБС и зернистый винил',.78,.018,.38),
    honey:finish('Медовая оплётка',.53,.012,.18),
    badge:finish('Гальваника АЗЛК',.28,.52),
    thread:finish('Шов и резина',.69,.025),
    metal:finish('Замок и ключи',.35,.71),
  }
  const place=(parent,name,x=0,y=0,z=0)=>{
    const g=new T.Group()
    g.name=name; g.position.set(x,y,z); parent.add(g)
    return g
  }
  const units=place(root,'Рулевое управление')
  units.scale.setScalar(.001)
  const shaft=place(units,'Колонка',0,-241,-491)
  shaft.rotation.x=-.395
  const wheel=place(shaft,'Рулевое колесо')
  const lock=place(units,'Замок зажигания',-196,-305,-680)
  const keys=place(lock,'Связка',0,-8,34)
  const rim=bundle(wheel), switches=bundle(shaft), barrel=bundle(lock), ring=bundle(keys)
  outerRim(rim.add,mat)
  spokes(rim.add,mat)
  horn(rim.add,mat)
  column(switches.add,mat)
  ignition(barrel,ring,mat)
  for(const collection of [rim,switches,barrel,ring]) collection.finish()
  let sway=0, tilt=0, ds=0, dtlt=0
  return function updateSteering(s,dt){
    wheel.rotation.z=-(s.wheelAngle??s.steer*14.3)
    // A short damped pendulum, driven by actual vehicle accelerations.
    const frames=Math.ceil(min(dt,.12)*120)
    const h=min(dt,.12)/max(frames,1)
    for(let i=0;i<frames;i++){
      ds+=(-137*sway-6.5*ds-10.5*s.ay)*h
      dtlt+=(-137*tilt-7*dtlt-9.8*s.ax)*h
      sway+=ds*h
      tilt+=dtlt*h
    }
    keys.rotation.set(tilt,.24*sway,sway)
  }
}
