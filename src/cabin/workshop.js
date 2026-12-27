import * as T from 'three'
import {chamfer} from './bevel.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function artwork(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=4
  return t
}
function rolledVinyl(type){
  let seed=87199
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const cloth=type==='cloth'
  const painted=type==='paint'
  const grain=artwork(512,512,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h)
    const fields=[4,16,64,178].map(n=>[n,Float32Array.from({length:n*n},()=>rnd()-.5)])
    const noise=([n,grid],u,v)=>{
      const x=u*n,y=v*n,a=x|0,b=y|0,tx=x-a,ty=y-b
      const line=j=>grid[j*n+a]*(1-tx)+grid[j*n+(a+1)%n]*tx
      return line(b)*(1-ty)+line((b+1)%n)*ty
    }
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const u=x/w,v=y/h
      const slow=noise(fields[0],u,v),pore=noise(fields[3],u,v)
      const fibre=cloth?24*Math.sin(2*Math.PI*x/4)*Math.cos(2*Math.PI*y/8):0
      const patina=slow*33+noise(fields[1],u,v)*22+noise(fields[2],u,v)*18
      const press=painted?0:(pore*43+(rnd()-.5)*32-(pore<-.26?28:0))
      const tone=painted?225+patina*.44+rnd()*4:192+patina*.79+press*.72+fibre
      const i=4*(y*w+x)
      img.data[i]=tone+slow*6;img.data[i+1]=tone;img.data[i+2]=tone-slow*4;img.data[i+3]=255
    }
    ctx.putImageData(img,0,0)
    for(let i=0;i<(painted?35:140);i++){
      const x=rnd()*w,y=rnd()*h
      ctx.strokeStyle=rnd()>.5?'rgba(255,245,225,.38)':'rgba(58,39,24,.22)'
      ctx.lineWidth=.3+rnd()
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-7,y+2,x-7-rnd()**4*44,y+5-rnd()*10);ctx.stroke()
    }
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  return grain
}

// Each surface is parameterized in metres, including the UVs. Curved parts share
// continuous normals. Only like materials are batched after placement.
export function workshop(root){
  const rubber=rolledVinyl('vinyl'),cloth=rolledVinyl('cloth'),paint=rolledVinyl('paint')
  const parts=new Map()
  const material=(color,roughness=.6,metalness=0,map=rubber,bumpScale=.00044)=>new T.MeshStandardMaterial({
    color,metalness,roughness,map,bumpMap:map,bumpScale,side:T.DoubleSide,envMapIntensity:.58
  })
  const m={
    vinyl:material(0x434956,.382),lip:material(0x343842,.39),blue:material(0x394b72,.33,.18),
    matte:material(0x1e1d23,.77),bright:material(0x6a7075,.4),
    void:material(0x09090b,.94,0,null),metal:material(0xbfc1bf,.26,.8,paint,.00005),
    ivory:material(0xffe9b4,.31,.05,paint,.00007),shell:material(0xfff9ec,.36,.24,paint,.00005),
    chrome:material(0xf3f5ff,.17,.9,null),fabric:material(0x8a6555,.92,0,cloth,.001),
    lining:material(0x514b49,.95,0,cloth,.0009),black:material(0x232428,.28,.21,paint,.00007),
    wood:material(0x87513a,.36,0,paint,.00013),red:material(0xb4271c,.37,.15,paint,.0001)
  }
  function add(mat,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0,uv=false){
    const g=geo.index?geo.toNonIndexed():geo
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z)
    if(!uv){
      const p=g.attributes.position,n=g.attributes.normal,v=[]
      for(let i=0;i<p.count;i+=3){
        const ax=Math.abs(n.getX(i)),az=Math.abs(n.getZ(i)),ay=Math.abs(n.getY(i))
        for(let j=i;j<i+3;j++){
          const u=ax>ay&&ax>az?p.getZ(j):p.getX(j)
          const w=ay>ax&&ay>az?p.getZ(j):p.getY(j)
          v.push(u*4,w*4)
        }
      }
      g.setAttribute('uv',new T.Float32BufferAttribute(v,2))
    }
    if(!parts.has(mat)) parts.set(mat,[])
    parts.get(mat).push(g)
  }
  function surface(mat,cols,rows,fn,scaleU=1,scaleV=1,custom=false){
    const p=[],uv=[],faces=[]
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows
      p.push(...fn(u,v))
      uv.push(u*scaleU,v*scaleV)
      if(i&&j){
        const k=j*(cols+1)+i
        faces.push(k-cols-2,k-cols-1,k,k,k-1,k-cols-2)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(faces)
    g.computeVertexNormals()
    add(mat,g,0,0,0,0,0,0,true)
  }
  const pad=(mat,x,y,z,w,h,d,r,rx=0,ry=0,rz=0)=>add(mat,chamfer(w,h,d,r),x,y,z,rx,ry,rz)
  function cable(mat,r,points,closed=false,n=4){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed)
    add(mat,new T.TubeGeometry(path,Math.max(1,Math.ceil((points.length-1)*.85)),r,n,closed))
  }
  function lathe(mat,profile,x,y,z,rx=Math.PI/2,ry=0,rz=0){
    add(mat,new T.LatheGeometry(profile.map(([r,v])=>new T.Vector2(r,v)),Math.max(...profile.map(p=>p[0]))>.014?16:9),x,y,z,rx,ry,rz)
  }
  function label(map,x,y,z,w,h,rx=0,ry=0,rz=0,brightness=1,lit=false){
    const Surface=lit?T.MeshStandardMaterial:T.MeshBasicMaterial
    const mat=new Surface({map,color:new T.Color().setScalar(brightness),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
    add(mat,new T.PlaneGeometry(w,h),x,y,z,rx,ry,rz,true)
    return mat
  }
  function bake(){
    for(const [mat,batch] of parts){
      const geo=mergeGeometries(batch,false)
      // Local occlusion of the recess under the dash, transmission tunnel and door returns.
      if(mat.isMeshStandardMaterial){
        const pos=geo.attributes.position
        const tint=new Float32Array(pos.count*3)
        for(let i=0;i<pos.count;i++){
          const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
          const foot=T.MathUtils.smoothstep(-y,.34,.82)*T.MathUtils.smoothstep(-z,.16,.84)
          const jamb=T.MathUtils.smoothstep(Math.abs(x-.365),.60,.76)
          const seam=Math.exp(-(((y+.255)/.017)**2))*.32
          const pocket=(1-T.MathUtils.smoothstep(0,.055,Math.abs(y+.344)))*(1-T.MathUtils.smoothstep(.093,.164,Math.abs(x-.366)))
          const shadow=z<-.598&&z>-.745?1-pocket*.53:1
          const dim=(1-.76*foot)*(1-.38*jamb)*(1-seam)*shadow
          tint[3*i]=dim;tint[3*i+1]=dim;tint[3*i+2]=dim
        }
        mat.vertexColors=true
        geo.setAttribute('color',new T.BufferAttribute(tint,3))
      }
      root.add(new T.Mesh(geo,mat))
      for(const g of batch) g.dispose()
    }
    parts.clear()
  }
  return {m,material,surface,pad,cable,lathe,label,bake,add}
}
