import * as T from 'three'

// Device-local units are CSS pixels on the glass. World and phone share a WebGL context.
const V=(...p)=>new T.Vector3(...p)
const {sin,cos,PI,min,max}=Math
function fabric(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d'),data=c.createImageData(256,256)
  let seed=1829
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    seed=Math.imul(seed,1664525)+1013904223|0
    const grain=seed/2147483648
    const stitch=cos(PI*x/4+1.9*sin(PI*y/4))+sin(PI*y/2)
    const value=192+grain*45+stitch*14+8*sin(x*PI/16)
    data.data.set([value,value,value,255],(y*256+x)*4)
  }
  c.putImageData(data,0,0)
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

function buildHand(group,w,h){
  const add=(geo,mat)=>{
    const mesh=new T.Mesh(geo,mat)
    group.add(mesh);return mesh
  }
  const tex=fabric()
  const mat=(color,roughness=.7,metalness=.03,cloth=false)=>new T.MeshStandardMaterial({
    color,roughness,metalness,side:T.DoubleSide,...(cloth?{map:tex,bumpMap:tex,bumpScale:1.15}:{})
  })
  const leather=mat(0x463933,.51,.04,true),stitch=mat(0xa78258,.8),dark=mat(0x17161a,.95)
  const cuff=mat(0x282c30,.93,0,true),coat=mat(0x32404c,.73,.03,true)
  const W=w/2,H=h/2
  // Swept, asymmetric sections. A shared moving frame keeps the seams on the inside of each finger.
  function sweep(rows,material,rib=0,seam=false){
    const path=new T.CatmullRomCurve3(rows.map(a=>V(...a.slice(0,3))))
    const n=(rows.length-1)*6,sides=32
    const pos=[],uv=[],idx=[],thread=[]
    let cross=V(0,0,1)
    for(let i=0;i<=n;i++){
      const t=i/n,c=path.getPoint(t),dir=path.getTangent(t)
      const right=V().crossVectors(dir,cross).normalize()
      cross=V().crossVectors(right,dir).normalize()
      const m=min(rows.length-2,Math.floor(i/6)),u=i/6-m
      const mix=j=>rows[m][j]*(1-u)+rows[m+1][j]*u
      for(let j=0;j<=sides;j++){
        const a=2*PI*j/sides
        const wrinkle=rib?1+rib*cos(12*a+.4*sin(11*t))+rib*1.7*sin(31*t+sin(4*a)):
          1+.013*sin(4*a+9*t)+.022*sin(38*t+2*sin(a))+.009*sin(83*t+4*a)
        const p=c.clone().addScaledVector(right,mix(3)*cos(a)*wrinkle).addScaledVector(cross,mix(4)*sin(a)*wrinkle)
        if(j===3)thread.push(p.clone().addScaledVector(cross,.9))
        pos.push(p.x,p.y,p.z);uv.push(j/sides*(rib?4:1.25),t*(rib?5:1.6))
        if(i&&j){
          const b=i*(sides+1)+j
          idx.push(b-sides-2,b-sides-1,b,b-sides-2,b,b-1)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx);g.computeVertexNormals()
    if(seam){
      const curve=new T.CatmullRomCurve3(thread)
      add(new T.TubeGeometry(curve,n,1.6,5,false),dark)
      const line=new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(n*2)),new T.LineDashedMaterial({color:stitch.color,dashSize:4,gapSize:3}))
      line.position.z=1.7;line.computeLineDistances();group.add(line)
    }
    return add(g,material)
  }
  const x=W,y=-H
  // Crook of the right wrist, padded jacket and rib-knit cuff.
  sweep([[x+466,y-770,-115,191,171],[x+323,y-416,-94,195,174],[x+245,y-274,-88,172,155],
    [x+204,y-216,-84,188,163],[x+178,y-174,-77,156,145],[x+160,y-149,-72,122,116]],coat,.037,true)
  sweep([[x+190,y-204,-80,136,108],[x+151,y-156,-75,129,103],[x+105,y-88,-73,122,99],
    [x+84,y-63,-70,125,105],[x+73,y-53,-68,110,94]],cuff,.026)
  sweep([[x+133,y-151,-80,87,73],[x+83,y-63,-92,112,83],[x+20,y+10,-104,142,91],
    [x-33,y+91,-112,166,96],[x-75,y+170,-122,158,92],[x-135,y+211,-130,125,71],[x-175,y+225,-139,20,22]],leather,0,true)
  // Four curled fingertips at successively lower heights around the far edge.
  for(let i=0;i<4;i++){
    const fy=H-161-i*76,tip=-W-9-i*2,r=[37,39,37,31][i]
    sweep([[W-85,fy-80,-101,46,43],[-68,fy-43,-102,48,42],[tip+45,fy-16,-83,r+8,r],
      [tip-13,fy-3,-55,r,r],[tip-22,fy,-21,r-2,r-4],[tip-18,fy+6,6,r-4,24],
      [tip-7,fy+10,17,r*.71,17],[tip+5,fy+12,18,3,3]],leather,0,true)
  }
  const reach=246
  const thumb=sweep([[x+8,y-63,-72,75,71],[x+60,y+10,-45,77,72],
    [x+78,y+reach*.43,-14,67,64],[x+71,y+reach*.65,10,53,54],[x+62,y+reach*.72,25,48,43],
    [x+41,y+reach*.91,37,45,40],[x+26,y+reach+6,38,36,34],[x+16,y+reach+21,36,22,22],[x+13,y+reach+27,36,2,3]],leather,0,true)
  function body(width,height,r,z,depth,material,bevel){
    const s=new T.Shape(),a=width/2-r,b=height/2-r
    s.absarc(a,b,r,0,PI/2);s.absarc(-a,b,r,PI/2,PI)
    s.absarc(-a,-b,r,PI,PI*1.5);s.absarc(a,-b,r,PI*1.5,PI*2)
    const o=add(new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:bevel,bevelThickness:bevel,bevelSegments:4,curveSegments:8}),material)
    o.position.z=z
    return o
  }
  body(w+27,h+28,37,-43,28,mat(0x232527,.58),5)
  body(w+22,h+24,36,-15,8,mat(0x646269,.38,.48),3)
  body(w+19,h+21,34,-8,5,mat(0x090a0e,.18),2)
  const rim=mat(0x858585,.46,.43)
  for(const s of [-1,1]){
    const key=body(6,s>0?57:93,2,-33,17,rim,1.6)
    key.position.set(s*(W+19),H*.48,-32)
  }
  const mic=body(52,4,2,-2,1,dark,.5)
  mic.position.y=H+6
  const lens=add(new T.CircleGeometry(3.4,16),mat(0x3a5370,.15,.4))
  lens.position.set(-43,H+6,-.3)
  return thumb
}

const W=310,H=548
// Size the screen in visual pixels, reserving space for simultaneous touch input.
export function phonePlacement(w,h,touch,pedalLeft,pedalTop){
  const portrait=h>w,small=touch&& !portrait
  const right=small?Math.min(w*.91,(pedalLeft||w*.8)-23):portrait?w-19:w*.904
  const bottom=portrait&&touch?(pedalTop||h*.82)-18:h*(small?.937:.959)
  const maxWidth=right-w*(portrait?.55:small?.565:.625)
  const width=min(346,max(108,maxWidth),W/H*(bottom-max(touch?59:36,h*(portrait?.32:small&&h<550?.248:.39))))
  const scale=max(.21,width/W)
  return {scale,x:min(w*.799,right-scale*W/2),y:bottom-scale*H/2}
}

export function handset(renderer){
  const shell=document.querySelector('.handset'),atlas=document.getElementById('atlas')
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,1,6000),rig=new T.Group()
  scene.add(rig,new T.HemisphereLight(0x9cbed9,0x725240,.82))
  const screen=new T.PointLight(0xc1edff,85000,870,2),lamp=new T.DirectionalLight(0xffc188,2.4)
  screen.position.set(8,40,136);rig.add(screen)
  lamp.position.set(-2,4,2);scene.add(lamp)
  const ray=new T.Raycaster(),mirror=new T.Matrix4().makeScale(1,-1,1)
  const css=new T.Matrix4()
  let ready=false,D,scale,x,y,opening=false,progress=0,at=0,finish=null
  function resize(){
    const w=innerWidth,h=innerHeight
    if(!ready){
      shell.style.width=W+'px';shell.style.height=H+'px'
      buildHand(rig,W,H)
      ready=true
    }
    const pedals=document.querySelector('.pedals').getBoundingClientRect()
    const touch=document.body.classList.contains('touch')
    ;({x,y,scale}=phonePlacement(w,h,touch,pedals.left,pedals.top))
    const viewport=window.visualViewport
    if(viewport&&viewport.height<h*.81){
      // With a landscape soft keyboard there may be room only for the search
      // field and first results. Keep the active field above the keyboard.
      const top=viewport.offsetTop+10,bottom=viewport.offsetTop+viewport.height-12
      y=max(top+scale*H/2,min(y,bottom-scale*H/2))
      const field=document.activeElement
      if(field instanceof HTMLInputElement&&shell.contains(field)){
        let point=field.offsetHeight/2
        for(let el=field;el&&el!==shell;el=el.offsetParent)point+=el.offsetTop
        const focusY=y+scale*(point-H/2-document.getElementById('musicApp').scrollTop)
        y-=max(0,focusY-bottom+15)
      }
    }
    D=h/(2*Math.tan(PI/8))
    camera.position.z=D;camera.aspect=w/h;camera.updateProjectionMatrix();camera.updateMatrixWorld()
    atlas.style.perspective=D+'px'
  }
  function show(){
    opening=true;finish=null;at=performance.now()
    atlas.hidden=false;atlas.classList.remove('lower')
    resize();pose(at)
  }
  function hide(done,instant=false){
    if(instant){
      progress=0;opening=false;finish=null
      atlas.hidden=true;atlas.classList.remove('lower')
      return
    }
    if(!opening)return
    opening=false;atlas.classList.add('lower');finish=done
  }
  function pose(now){
    const t=now*.001
    const dt=min(.09,max(0,(now-at)*.001));at=now
    progress=min(1,max(0,progress+dt*(opening?2.2:-3.15)))
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)progress=opening?1:0
    const f=progress*progress*(3-2*progress),away=1-f
    const air=sin(t*1.53)
    rig.position.set(x-innerWidth*.5+away*innerWidth*.115+scale*air*.9,
      innerHeight*(.5-.98*away)-y+scale*(1.4*sin(t*1.9)-19*sin(progress*PI*2)), -away*D*.28)
    rig.scale.setScalar(scale)
    rig.rotation.set(-.047+away*.54+.003*air,-.12-away*.29,.042+away*.34+sin(t*.86)*.003,'ZXY')
    rig.updateMatrixWorld()
    css.copy(mirror).multiply(rig.matrixWorld).multiply(mirror)
    shell.style.transform='matrix3d('+css.elements.join(',')+')'
    if(!progress&&!opening&&finish){
      const done=finish;finish=null;atlas.hidden=true;done()
    }
  }
  function draw(){
    if(atlas.hidden)return
    pose(performance.now())
    if(atlas.hidden)return
    renderer.autoClear=false;renderer.clearDepth()
    renderer.render(scene,camera);renderer.autoClear=true
  }
  function local(x,y){
    ray.setFromCamera({x:2*x/innerWidth-1,y:1-2*y/innerHeight},camera)
    const r=ray.ray.clone().applyMatrix4(rig.matrixWorld.clone().invert())
    const p=r.at(-r.origin.z/r.direction.z,V())
    return [p.x+W/2,H/2-p.y-document.querySelector('.phoneBar').offsetHeight]
  }
  const place=()=>{if(!atlas.hidden)resize()}
  window.addEventListener('resize',place)
  window.visualViewport?.addEventListener('resize',place)
  window.visualViewport?.addEventListener('scroll',place)
  return {show,hide,draw,local,get moving(){return progress<1||!opening}}
}
