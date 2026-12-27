import * as T from 'three'

// Rounded stamped surround and reflector cups in the pressed rear apron.
// Depth is relative to its outer skin. The clear lens sits in front of the bulbs.
const Z=2.176, Y=.456, X=.504
// Measure along the face of the photographed unit, from the boot outwards.
// Three lamp sockets and one passive retroreflector under a clear moulding.
const clearWidth=.446,clearHeight=.098
const cuts=[0,.254,.552,.728,1]
const screws=[.022,.28,.738,.977]
const local=t=>(t-.5)*clearWidth
const cells=cuts.slice(1).map((end,i)=>({
  center:local((cuts[i]+end)/2),width:(end-cuts[i])*clearWidth
}))
const wrap=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
function surround(x,y,w,h,r,z,steps=4){
  const p=[]
  for(let k=0;k<4;k++){
    const a=k*Math.PI*.5
    const cx=(k===0||k===3?1:-1)*(w*.5-r)
    const cy=(k<2?1:-1)*(h*.5-r)
    for(let i=0;i<=steps;i++){
      const t=a+i*Math.PI/(2*steps)
      p.push([x+cx+r*Math.cos(t),y+cy+r*Math.sin(t),Z+z])
    }
  }
  p.push(p[0])
  return p
}

export function rearLampPressings(b){
  for(const d of [-1,1]){
    const x=d*X
    const ring=(w,h,r,z)=>surround(x,Y,w,h,r,z)
    // Black rubber base, a rolled chrome strip on the side wall, thin dark lip.
    b.grid([ring(.464,.125,.030,-.001),ring(.468,.128,.031,.007),
      ring(.461,.119,.027,.022)],0x202124,'black')
    b.grid([ring(.462,.120,.027,.016),ring(.464,.121,.028,.023),
      ring(.461,.117,.026,.026),ring(.457,.114,.025,.028)],0xc9cdd3,'metal')
    b.grid([ring(.457,.114,.025,.027),ring(.455,.109,.024,.037),
      ring(.451,.104,.023,.045),ring(.441,.094,.019,.046)],0x19191c,'black')
    b.box(x,Y,Z+.004,.447,.103,.009,.004,0x282629,'black')
    for(const [i,{center,width}] of cells.entries()){
      const cx=x+d*center
      if(i===2){
        // A flat silvered backing. The corner cubes are cut into the clear lens.
        b.box(cx,Y,Z+.025,width-.005,.091,.014,0,0xb2bfca,'lens')
        b.grid([surround(cx,Y,width-.003,.094,.005,.035,2),
          surround(cx,Y,width-.009,.087,.003,.036,2)],0xbdc2c9,'metal')
        continue
      }
      // Spun paraboloid blending into a square mouth. Leave a socket bore.
      const radial=(w,h,depth,power)=>wrap(12,t=>{
        const a=2*Math.PI*t,u=Math.cos(a),v=Math.sin(a)
        return [cx+w*Math.sign(u)*Math.abs(u)**power,
          Y+h*Math.sign(v)*Math.abs(v)**power,Z+depth]
      })
      b.grid([radial(.014,.014,.010,1),radial(.031,.031,.013,1),
        radial(width*.409,.039,.027,.59),radial(width*.5-.003,.046,.035,.29)],0xc6c9ca,'metal')
      b.grid([radial(.014,.014,.010,1),radial(.009,.009,.017,1)],0x504f49,'metal')
      b.deposit(new T.CircleGeometry(.009,12).translate(cx,Y,Z+.017),0xaba599,'metal')
      // The small dark horseshoe and filament are under the moulded cover.
      b.deposit(new T.SphereGeometry(.0115,8,4,0,Math.PI*2,0,Math.PI/2)
        .rotateX(Math.PI/2).translate(cx,Y,Z+.018),0x988f7b,'lens')
      b.grid([[-.004,.003],[-.003,-.002],[.003,-.002],[.004,.003]].map(([u,y])=>
        [[cx+u,Y+y,Z+.0296],[cx+u+.0009,Y+y+.001,Z+.0296]]),0x473c2c,'black')
      b.box(cx,Y-.0019,Z+.030,.006,.0011,.0006,0,0xffebbf,'lens')
    }
    for(const u of cuts.slice(1,-1)){
      const cx=x+d*local(u)
      b.box(cx,Y,Z+.024,.005,.094,.031,0,0x242226,'black')
      b.box(cx,Y,Z+.040,.0015,.092,.001,0,0xb6b9bd,'metal')
    }
    for(const u of screws){
      const sx=x+d*local(u),sy=Y-.002
      const bore=(radius,z)=>wrap(10,q=>[sx+radius*Math.cos(q*Math.PI*2),
        sy+radius*Math.sin(q*Math.PI*2),Z+z])
      b.grid([bore(.009,.046),bore(.006,.052)],0x222328,'black')
      b.grid([bore(.0057,.052),bore(.0052,.054),bore(.0035,.0555)],0xe2e6ed,'metal')
      b.deposit(new T.CircleGeometry(.0036,10).translate(sx,sy,Z+.0555),0xb3bdc7,'metal')
      b.box(sx,sy,Z+.05565,.008,.0009,.0004,0,0x302e2b,'black',0,0,(u-.5)*.46*d)
    }
    // Folded inboard stays beside the clear units. The left stay has lost its paint.
    const stay=d<0?0x734832:0xb0b2b1
    const fold=[[.268,.359,.006],[.262,.374,.036],[.246,.432,.045],
                [.243,.458,.042],[.243,.481,.021],[.243,.503,.000]]
    b.grid(fold.map(([u,h,z])=>[[-.012,-.006],[-.009,0],[.009,0],[.012,-.006]]
      .map(([a,b])=>[d*(u+a),h,Z+z+b])),stay,'paint')
    for(const [u,h,z] of [[.243,.466,.039],[.263,.373,.036]]){
      b.deposit(new T.CylinderGeometry(.006,.007,.006,6,1,false).rotateX(Math.PI/2)
        .translate(d*u,h,Z+z),0x878076,'metal')
    }
  }
}

// One shared, mip-filtered tooling map. RGB holds the normals of the
// moulded prisms, A carries the optical density of the inner facets.
// Coordinates correspond to physical distances across the lamp in mm.
function flutes(){
  const w=1152,h=256,pixels=new Uint8Array(w*h*4)
  const {sin,cos,floor,abs,hypot,PI,min,max}=Math
  const tau=2*PI,fract=t=>t-floor(t),mm=clearWidth*1000
  for(let i=0;i<w*h;i++){
    const uv=(i%w+.5)/w,x=(uv-.5)*mm,y=((floor(i/w)+.5)/h-.5)*clearHeight*1000
    const section=uv<cuts[1]?0:uv<cuts[2]?1:uv<cuts[3]?2:3
    const u=x-cells[section].center*1000
    const r=max(.01,hypot(u,y)),margin=cells[section].width*500-abs(u)
    let dx,dy,t
    if(margin<3||abs(y)>45){
      dx=.41*sin(tau*margin/3.6)
      dy=.36*sin(tau*abs(y)/3.6)
      t=.2+.15*dy
    }else if(section===0){
      // Stacked horizontal cylindrical ribs and a narrow return band.
      const phase=tau*y/2.5
      dy=.62*sin(phase)+.12*sin(phase*2)
      dx=.08*sin(tau*u/11)+.06*sin(tau*u/4)
      if(abs(y-12)<3||abs(y+17)<2)dx+=.34*sin(tau*x/2.8)
      t=.45+.27*cos(phase)+.15*dx
    }else if(section===1){
      // Fresnel echelons, with a small smooth centre over the filament.
      const phase=r/4.28
      const slope=r<3.2?.13:r>47?.09:1.28*(fract(phase)-.5)+.16*sin(tau*phase)
      dx=slope*u/r;dy=slope*y/r
      t=.46+.28*cos(tau*phase)+.15*(dx+dy)
    }else if(section===2){
      // Staggered diamond tooling. Three distinct return planes in each prism.
      const a=fract((u+.76*y)/6.2),b=fract((u-.76*y)/6.2)
      const face=a+b<.79?0:a>b?1:2
      dx=[-.47,.27,.27][face];dy=[.08,.5,-.5][face]
      const seam=min(a,b,1-a,1-b)
      t=(seam<.08?.1:[.78,.38,.57][face])+.09*cos(u*.53+y*.21)
    }else{
      const phase=tau*u/4.15
      dx=.6*sin(phase)+.12*sin(phase*2)
      dy=.064*sin(tau*y/14)
      t=.4+.28*cos(phase)+.11*dy
    }
    for(const p of screws){
      const a=(uv-p)*mm,b=y+2
      if(abs(a)>10||abs(b)>10)continue
      const bore=hypot(a,b)
      if(bore<10){
        const k=.65*sin((bore-7)*1.14)/max(bore,.1)
        dx=k*a;dy=k*b;t=.22
      }
    }
    pixels.set([128+dx*126,128+dy*126,128+126*Math.sqrt(max(0,1-dx*dx-dy*dy)),
      255*min(1,max(0,t))],4*i)
  }
  const map=new T.DataTexture(pixels,w,h)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

export function rearLamps(root){
  const pos=[],uv=[],idx=[]
  for(const d of [-1,1]){
    const offset=pos.length/3
    const layers=[[.440,.093,.018,.03],[clearWidth,clearHeight,.021,.043],
      [.445,.097,.020,.046],[.441,.094,.019,.048],[.412,.085,.017,.0495]]
    for(const [k,section] of layers.entries()){
      const points=surround(d*X,Y,...section)
      for(const [i,p] of points.entries()){
        const j=pos.length/3,m=points.length
        pos.push(...p)
        uv.push(.5+d*(p[0]-d*X)/clearWidth,.5+(p[1]-Y)/clearHeight)
        if(k&&i)idx.push(j-m-1,j-m,j,j,j-1,j-m-1)
      }
    }
    const j=pos.length/3
    pos.push(d*X,Y,Z+.05);uv.push(.5,.5)
    const sides=(j-offset)/layers.length
    for(let i=j-sides;i<j-1;i++)idx.push(i,i+1,j)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(idx)
  geometry.computeVertexNormals()
  const drive={value:new T.Vector4()}
  const glass=new T.MeshStandardMaterial({
    color:0x99a9b2,roughness:.124,transparent:true,depthWrite:false,
    opacity:.48,normalMap:flutes(),envMapIntensity:1.97
  })
  glass.onBeforeCompile=shader=>{
    shader.uniforms.drive=drive
    shader.vertexShader='varying float lampSide;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlampSide=sign(position.x);')
    shader.fragmentShader='uniform vec4 drive; varying float lampSide;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      // vNormalMapUv.x always runs from inboard to outboard.
      vec2 uvLamp=vNormalMapUv;
      float u=uvLamp.x;
      const vec3 cuts=vec3(${cuts.slice(1,-1).join(',')});
      float left=u<cuts.x?0.:u<cuts.y?cuts.x:u<cuts.z?cuts.y:cuts.z;
      float right=u<cuts.x?cuts.x:u<cuts.y?cuts.y:u<cuts.z?cuts.z:1.;
      bool reflector=left==cuts.y;
      vec2 cell=vec2((u-.5*(left+right))*${(clearWidth/clearHeight).toFixed(5)},uvLamp.y-.5);
      vec4 die=texture2D(normalMap,uvLamp);
      vec2 prism=die.xy-.5;
      float r=length(cell+prism*.16);
      float offAxis=1.-abs(dot(normal,normalize(vViewPosition)));
      float shine=smoothstep(.53,.96,die.w+.26*offAxis);
      float rim=smoothstep(.28,.35,r)*(1.-smoothstep(.35,.43,r));
      float inner=exp(-14.*r*r);
      float lobe=.49+.94*die.w+.54*prism.x;
      float edge=min(u-left,right-u);
      float aa=clamp(fwidth(u)*.46,.001,.014);
      float rib=1.-smoothstep(.004-aa,.008+aa,edge);
      float glint=1.-smoothstep(.001,.004+aa,abs(edge-.009));
      float aperture=smoothstep(.009,.029,edge)*(1.-smoothstep(.394,.48,abs(cell.y)));
      outgoingLight*=.19+.95*die.w;
      outgoingLight+=vec3(.9,.97,1.)*(.009+.17*shine+.055*rim+.06*inner)*lobe;
      if(reflector){
        float retro=.35+.65*pow(max(0.,1.-offAxis),8.);
        outgoingLight=outgoingLight*.43+vec3(.92,.96,1.)*retro*(.032+.34*die.w*die.w);
      }
      outgoingLight=mix(outgoingLight,vec3(.006,.007,.01),.89*rib);
      outgoingLight+=vec3(.13,.14,.15)*glint*(.3+die.w);
      diffuseColor.a+=.066+.31*offAxis+.21*shine+.32*rib+(reflector?.24:0.);
      float energy=aperture*(.085+.74*inner+.09*rim)*lobe;
      vec3 bulb=u<cuts.x ? vec3(1.,.89,.67)*drive.x :
                u<cuts.y ? vec3(1.,.012,.003)*(drive.y+drive.z) :
                reflector ? vec3(0.) : vec3(1.,.24,.008)*max(0.,drive.w*lampSide);
      float level=bulb.r*energy;
      if(u>=cuts.x)outgoingLight*=mix(vec3(1.),vec3(1.,.08,.035),smoothstep(.04,.64,level));
      outgoingLight+=bulb*energy+bulb.r*vec3(.29,.083,.014)*exp(-119.*r*r);
      diffuseColor.a=min(.985,diffuseColor.a+.64*level);
      #include <opaque_fragment>`)
  }
  const lens=new T.Mesh(geometry,glass)
  lens.name='Clear rear lenses'
  lens.renderOrder=3
  root.add(lens)
  return (s,view)=>{
    drive.value.set(s.gear<0?2.1:0,.145,s.braking>.025?2.65:0,Math.sign(view?.turnSignal||0)*2.4)
  }
}
