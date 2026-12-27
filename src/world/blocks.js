import {fiveCorner,altaiBarriers} from './commercial/altai.js'
import {altaiId} from './commercial/altaiSite.js'
import {details} from './architecture/details.js'
import {civic} from './civic.js'
import {marketCorner,crossRail,crossingRails} from './architecture/market.js'
import {mall,foodKiosk} from './commercial/romanova.js'
import {furnishings,panel,parked} from './architecture/parking.js'
import {layoutLights} from './lighting/poles.js'
import {assignSites} from './commercial/sites.js'
import {storefront,theme} from './commercial/fronts.js'
import * as T from 'three'
import {elevation,segments,spatial,city} from './network.js'
import {batch,haloTexture} from './street.js'
import {lettering,station} from './landmarks.js'
import {forest} from './forest.js'
import {styles,houseStyle,isSmall,isWorkshop} from './facades.js'
const {cos,sin,hypot,floor,ceil,max,min,PI}=Math
const V=(x,y,z)=>new T.Vector3(x,y,z)
const size=64,key=(i,j)=>65536*i+j
const tile=(x,z)=>key(floor(x/size),floor(z/size))
function seed(value){
  let n=value|0
  return ()=>((n=Math.imul(n,1664525)+1013904223)>>>0)/4294967296
}
function terrainTile(i,j,network,material){
  const n=size+1,len=n*n,pos=new Float32Array(len*3),uv=new Float32Array(len*2)
  const shoulder=new Float32Array(len*3),index=new Uint16Array(size*size*6)
  const wear=new Uint8Array(len*2)
  let l=0
  for(let v=0;v<n;v++)for(let u=0;u<n;u++){
    const x=i*size+u,z=j*size+v,k=v*n+u,p=network.terrain(x,z)
    pos[3*k]=x;pos[3*k+1]=p.height;pos[3*k+2]=z
    uv[2*k]=p.offset;uv[2*k+1]=p.along
    shoulder[3*k]=p.edge;shoulder[3*k+1]=Number(p.ice)
    shoulder[3*k+2]=p.road?.tier||2
    wear[2*k]=p.cleared*255;wear[2*k+1]=network.groundShade(x,z)*255
    if(u&&v){
      index[l++]=k-n-1;index[l++]=k-1;index[l++]=k
      index[l++]=k;index[l++]=k-n;index[l++]=k-n-1
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(pos,3))
  g.setAttribute('uv',new T.BufferAttribute(uv,2))
  g.setAttribute('shoulder',new T.BufferAttribute(shoulder,3))
  g.setAttribute('wear',new T.BufferAttribute(wear,2,true))
  g.setIndex(new T.BufferAttribute(index,1))
  g.computeVertexNormals()
  return new T.Mesh(g,material)
}
function wallBatch(){
  const positions=[],normals=[],colors=[],uv=[],modules=[]
  function wall(a,b,base,floors,paint,winding,style,door){
    const dx=b[0]-a[0],dz=b[1]-a[1],length=hypot(dx,dz)
    const tint=new T.Color(paint)
    let bays=length<2?0:max(1,Math.round(length/styles[style].bay))
    if(door&&bays%2===0)bays++
    const offset=(Math.round(a[0]*10)^Math.round(a[1]*10))&255
    for(const [u,v] of [[0,0],[0,1],[1,1],[1,1],[1,0],[0,0]]){
      positions.push(a[0]+u*dx,base+(v?floors*3.22:-3.5),a[1]+u*dz)
      normals.push(dz/length*winding,0,-dx/length*winding)
      colors.push(tint.r,tint.g,tint.b)
      modules.push(style,offset,door?Math.floor(bays/2):255)
      uv.push(u*bays,v?floors:-3.5/3.22)
    }
  }
  function build(group,mat){
    if(!positions.length)return
    const geo=new T.BufferGeometry()
    geo.setAttribute('modulesInfo',new T.Uint8BufferAttribute(modules,3))
    for(const [key,array] of [['position',positions],['normal',normals],['pigment',colors],['uv',uv]])
      geo.setAttribute(key,new T.Float32BufferAttribute(array,key==='uv'?2:3))
    group.add(new T.Mesh(geo,mat))
  }
  return {wall,build}
}
function building(h,mesh,walls,net,group,lamps,obstacles,compact){
  const [g,floors,name]=h
  if(name==='Вокзал Черепаново'){station(mesh,group);return}
  const points=g.map(([x,z])=>new T.Vector2(x,z))
  const winding=Math.sign(T.ShapeUtils.area(points))||1
  const center=points.reduce((v,p)=>v.add(p),new T.Vector2()).multiplyScalar(1/g.length)
  const base=elevation(center.x,center.y)+.24,top=base+floors*3.22
  const area=Math.abs(T.ShapeUtils.area(points))
  const {choice,style,paint}=houseStyle(h,area)
  const shops=net.shops.get(h[4])
  if(h[4]===altaiId&&shops?.length){
    fiveCorner(h,shops[0].store,base,mesh,group,lamps,net)
    return
  }
  if(marketCorner(h,base,mesh,group,shops)){
    for(const item of shops||[])if(item.store.id!=='wb-107583343')storefront(item,mesh,group,base)
    return
  }
  const small=!shops&&isSmall(style)
  if(net.passages.has(h)){
    mesh.box(V(center.x,top,center.y),max(...g.map(p=>Math.abs(p[0]-center.x)))*2,.34,max(...g.map(p=>Math.abs(p[1]-center.y)))*2,0,0xbabec6)
    return
  }
  let front,nearest=Infinity
  const v=(p,y)=>V(p[0],y,p[1])
  for(let i=0;i<g.length;i++){
    const a=g[i],b=g[(i+1)%g.length]
    const dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz)
    if(len>4.6){
      const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,nx=winding*dz/len,nz=-winding*dx/len
      const street=net.nearest(x,z,true)
      if(street&&street.dist<nearest&&(street.x-x)*nx+(street.z-z)*nz>street.dist*.36){
        nearest=street.dist
        front={x,z,nx,nz,len,street,i}
      }
    }
    mesh.rod(v(a,top-.09),v(b,top-.09),.19,0x494546)
    mesh.rod(v(a,top+.047),v(b,top+.047),.22,0xcdd5df)
    if(!small)mesh.rod(v(a,base+.22),v(b,base+.22),.27,0x605858)
    if(i%2===0)mesh.rod(v(a,base-.2),v(a,top),.14,small?0x958271:0x747677)
  }
  for(let i=0;i<g.length;i++)
    walls.wall(g[i],g[(i+1)%g.length],base,floors,paint,winding,style,!isWorkshop(style)&&i===front?.i)
  const special=civic(h,base,mesh,group,lamps)
  if(h[4]===106798196){
    mall(h,shops||[],mesh,group,base,lamps)
  }else if(shops){
    for(const item of shops)storefront(item,mesh,group,base)
  }else if(front&&!special&&!isWorkshop(style)){
    details({mesh,group,front,base,top,style,choice,h,net,small,obstacles,compact})
    const {x,z,nx,nz,len,street}=front
    const p=(d,h,r=0)=>V(x+d*nx+r*nz,base+h,z+d*nz-r*nx)
    const yaw=Math.atan2(-nx,nz)
    const box=(d,h,w,t,depth,c,r=0)=>mesh.box(p(d,h,r),w,t,depth,yaw,c)
    const band=small?1.27:2.36
    box(.09,1.3,band+.22,2.62,.24,0x857767)
    box(.23,1.26,band,2.49,.084,small?0x473329:0x343739)
    if(!small)for(const side of [-1,1]){
      box(.29,1.52,.81,1.32,.07,0x878578,side*.54)
      box(.32,1.07,.06,.47,.12,0xafafab,side*.14)
    }
    box(.64,2.64,band+.74,.14,1.52,0x433b3b)
    box(.64,2.74,band+.74,.085,1.54,0xc3cbd5)
    if(style!==12)box(.53,2.55,.62,.045,.14,[2.9,1.49,.43])
    box(.47,.014,band+.41,.27,.93,0x787271)
    box(1.07,-.12,band+.41,.26,.42,0x635f5f)
    if(style===4&&len>11&&street.dist>street.width*.5+2.4){
      const count=Math.round(len/styles[style].bay)|1
      for(let f=1;f<floors;f++)for(let i=1;i<count-1;i+=3){
        const r=len*((i+.5)/count-.5),y=f*3.22
        box(.54,y,2.86,.18,1.15,0x8f8c80,r)
        box(1.06,y+.51,2.75,.86,.07,0x627079,r)
        box(1.06,y+1.02,2.83,.09,.12,0xdbe4eb,r)
        for(const side of [-1,1])box(.55,y+.51,.07,.91,1.05,0x59656c,r+side*1.36)
      }
    }
    if(name&&len>8){
      const text=name.startsWith('Администрация')?'АДМИНИСТРАЦИЯ':name.toUpperCase()
      lettering(group,text,p(.21,3.06),-yaw,min(len*.84,6.2),.67)
    }
  }
  const roof=0xcdd7e4
  if((small||style===3||style===4||style===6||style===13||style===14||name.includes('Вокзал'))&&g.length===4){
    const [a,b,c,d]=g.map(p=>v(p,top))
    const verts=[a,b,c,d]
    if(a.distanceTo(b)>b.distanceTo(c))verts.push(verts.shift())
    const [A,B,C,D]=verts
    const H=min(3.2,A.distanceTo(B)*(small?.27:.185))
    const L=A.clone().lerp(B,.5),R=D.clone().lerp(C,.5)
    L.y+=H;R.y+=H
    const hip=style===2||style===3||style===1&&choice>.76
    if(hip){
      const shift=min(.35,A.distanceTo(B)*.38/L.distanceTo(R))
      const left=L.clone()
      L.lerp(R,shift);R.lerp(left,shift)
    }
    mesh.tri(A,B,L,hip?roof:paint);mesh.tri(C,D,R,hip?roof:paint)
    if(!hip&&H>1.2){
      for(const [p,q,r] of [[A,B,L],[C,D,R]]){
        const u=p.clone().lerp(q,.43),v=p.clone().lerp(q,.57)
        mesh.rod(u.lerp(r,.28),v.lerp(r,.28),.47,0x252328)
        mesh.rod(p,r,.135,0xb6b9af);mesh.rod(q,r,.135,0xb6b9af)
      }
    }
    for(const [p,q] of [[A,D],[B,C]]){
      mesh.tri(p,L,R,roof);mesh.tri(p,R,q,roof)
      mesh.rod(p,q,.29,roof)
    }
    const at=A.clone().lerp(C,.35)
    at.y+=H*.53
    mesh.box(at,.51,H+.86,.58,0,0x693f32)
    at.y+=H*.5+.44
    mesh.box(at,.62,.11,.68,0,roof)
  }else{
    for(const face of T.ShapeUtils.triangulateShape(points,[])){
      const [a,b,c]=face.map(i=>v(g[i],top+.10))
      mesh.tri(a,b,c,roof)
    }
  }
}
// Only static object descriptors are kept for distant parts of town.
function layout(net){
  const cells=new Map(),collision=spatial(10)
  function add(x,z,kind,o){
    const k=tile(x,z)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push([kind,o])
  }
  function barrier(x,z,X,Z,r){
    const dx=X-x,dz=Z-z
    collision.insert({x,z,dx,dz,l2:dx*dx+dz*dz,r},x,z,X,Z,r+2)
  }
  for(let h of city.houses){
    // Two factory corners project into Vostochnaya. Keep the raw map intact.
    if(h[0].some(([x,z])=>x>2050&&x<2095&&z>820&&z<835)){
      h=[h[0].map(([x,z])=>{
        const p=net.nearest(x,z,true)
        if(!p||p.name!=='Восточная улица'||p.dist>=3.6||!p.dist)return [x,z]
        return [p.x+(x-p.x)*3.6/p.dist,p.z+(z-p.z)*3.6/p.dist]
      }),...h.slice(1)]
    }
    const g=h[0]
    if(h[4]===107583340||h[4]===107583343){
      const [a,b]=g,angle=Math.atan2(b[1]-a[1],b[0]-a[0]),east=h[4]===107583343
      const [x,z]=east?a:b,u=east?1.15:-1.15,c=cos(angle),s=sin(angle)
      const X=x+u*c-1.1*s,Z=z+u*s+1.1*c
      barrier(X,Z,X,Z,2.63)
    }
    if(h[4]===106798196){
      const [a,b]=g[4],dx=g[3][0]-a,dz=g[3][1]-b,len=hypot(dx,dz)
      const point=(r,d)=>[a+(dx*r-dz*d)/len,b+(dz*r+dx*d)/len]
      for(const r of [-15,-5,7,16]){
        const [u,v]=point(r,9.6)
        barrier(u,v,u,v,.09);net.shade(u,v,.43)
      }
      barrier(...point(-3.22,2.6),...point(3.22,2.6),.15)
      net.shade(...point(0,1),3.1)
    }
    const x=g.reduce((s,p)=>s+p[0],0)/g.length,z=g.reduce((s,p)=>s+p[1],0)/g.length
    add(x,z,'house',h)
    if(net.passages.has(h))continue
    if(h[2]==='Вокзал Черепаново')barrier(431.5,-394,432,-402,.16)
    for(let i=0;i<g.length;i++)barrier(...g[i],...g[(i+1)%g.length],.07)
  }
  layoutLights(net,add,barrier)
  crossingRails(add,barrier)
  furnishings(net,add,barrier)
  // Cars in the 2025 views occupy the aprons south of the two crossings.
  // The vehicles are illustrative. Keep both central storefronts accessible.
  for(const [x,z,yaw,index] of [[71.4,543,1.29,1],[72,546.5,1.44,3],[73.3,553,1.48,4],[91,537,-1.82,0],[92.6,545,-1.69,2],[93.2,548.5,-1.73,1],[94,552,-1.68,3]]){
    const dx=-sin(yaw),dz=cos(yaw)
    if([-1.45,0,1.45].some(t=>collide(x+t*dx,z+t*dz,1.15)||net.inHouse(x+t*dx,z+t*dz)||net.edge(x+t*dx,z+t*dz)<1.35))continue
    add(x,z,'parked',{x,z,yaw,index})
    barrier(x-dx*1.39,z-dz*1.39,x+dx*1.39,z+dz*1.39,.86)
    for(const t of [-1.4,0,1.4])net.shade(x+t*dx,z+t*dz,1.42)
  }
  const {shops,markers}=assignSites(net)
  net.shops=shops
  if(shops.has(altaiId))altaiBarriers(barrier)
  for(const units of shops.values())for(const {side:s} of units){
    net.clearEntry(s)
    const d=Math.min(1.3,Math.max(.1,net.edge(s.x,s.z)-1.4))
    const k=Math.min(1.33,s.len*.33)
    const x=s.x+d*s.nx,z=s.z+d*s.nz
    if(net.edge(x,z)>1.3)barrier(x-s.nz*k,z+s.nx*k,x+s.nz*k,z-s.nx*k,.12)
  }
  for(const item of markers){
    const {x,z,kiosk}=item.side
    add(x,z,'marker',item)
    if(kiosk)barrier(x-1.42,z+1.07,x+1.42,z-1.07,1.65)
    else barrier(x,z,x,z,.13)
  }
  for(const line of city.rails)segments(line,p=>{
    for(let s=0;s<p.length;s+=8){
      const a=p.x+s*p.dx,b=p.z+s*p.dz,t=min(p.length-s,8)
      add(a,b,'rail',{a,b,dx:p.dx,dz:p.dz,t,mast:floor((s+p.start)/50)!==floor((s+p.start+t)/50)})
    }
  })
  for(const [x,z] of city.crossings){
    const p=net.nearest(x,z)
    for(const side of [-1,1]){
      const a=p.x+side*(cos(p.heading)*(p.width/2+1.7)-sin(p.heading)*8)
      const b=p.z+side*(sin(p.heading)*(p.width/2+1.7)+cos(p.heading)*8)
      if(net.edge(a,b)>.6&&!net.onRail(a,b))add(a,b,'cross',{x:a,z:b,angle:p.heading})
    }
  }
  function collide(x,z,r=1){
    let hit
    for(const b of collision.at(x,z)){
      const t=b.l2?max(0,min(1,((x-b.x)*b.dx+(z-b.z)*b.dz)/b.l2)):0
      const dx=x-b.x-t*b.dx,dz=z-b.z-t*b.dz,d=hypot(dx,dz)
      const depth=r+b.r-d
      if(depth>0&&(!hit||depth>hit.depth))hit={depth,nx:d?dx/d:1,nz:d?dz/d:0}
    }
    return hit
  }
  return {cells,collide}
}

function streetLight({pole,wire},mesh){
  const {x,z,y,dx,dz,height,intensity,bulb}=pole
  const p=(d,h)=>V(x-dz*d,y+h*(height/7.12),z+dx*d)
  const yaw=Math.atan2(dx,-dz)
  mesh.rod(p(0,-.45),p(0,8.2),.24,0x79726c,true)
  mesh.rod(p(0,6.5),p(-2.62,7.46),.078,0x595a61,true)
  mesh.rod(p(0,6),p(-1.45,7.04),.044,0x505054)
  mesh.box(p(-2.64,7.41),.96,.18,.41,yaw,0x414046,-.07)
  mesh.box(p(-2.65,7.27),.79,.12,.34,yaw,intensity?bulb.tint.map(v=>v*14):0x363439)
  mesh.box(p(0,7.92),1.46,.15,.14,yaw,0x675548)
  for(const d of [-.55,.55]){
    mesh.rod(p(d,7.92),p(d,8.25),.11,0x383234)
    if(!wire)continue
    const end=V(wire.x-wire.dz*d,wire.y+8.25*wire.height/7.12,wire.z+wire.dx*d)
    const start=p(d,8.25)
    let a=start
    for(let i=1;i<=6;i++){
      const b=start.clone().lerp(end,i/6)
      b.y-=.78*sin(PI*i/6)
      mesh.rod(a,b,.032,0x25212a)
      a=b
    }
  }
}
function rail({a,b,dx,dz,t,mast},mesh,net){
  function p(s,d,h){
    const x=a+dx*s-dz*d,z=b+dz*s+dx*d
    return V(x,elevation(x,z)+h,z)
  }
  for(const d of [-.76,.76]){
    mesh.rod(p(0,d,.135),p(t,d,.135),.105,0x555054)
    mesh.rod(p(0,d,.19),p(t,d,.19),.065,0x928e86)
  }
  for(let s=.38;s<t;s+=.85)mesh.rod(p(s,-1.3,.08),p(s,1.3,.08),.21,0x514941)
  if(mast&&net.edge(a,b)>4){
    mesh.rod(p(0,3.1,0),p(0,3.1,8),.26,0x797677)
    mesh.rod(p(0,3.1,6.5),p(0,-.45,6.5),.11,0x474248)
    mesh.rod(p(0,3.1,7.9),p(0,.25,6.5),.067,0x423f41)
  }
  mesh.rod(p(0,0,6.45),p(t,0,6.45),.045,0x403c38)
}
function roadSign({x,z,angle},mesh,cross){
  const p=(h,d=0)=>V(x+cos(angle)*d,elevation(x,z)+h,z+sin(angle)*d)
  mesh.rod(p(-.2),p(3.05),.086,0x84817a)
  if(cross){
    for(const sign of [-1,1]){
      mesh.box(p(2.68),1.62,.21,.08,angle,0xcb3124,sign*.48)
      mesh.box(p(2.68),1.53,.116,.09,angle,0xf7f5ec,sign*.48)
      mesh.box(p(2.02,.27*sign),.35,.35,.24,angle,0x191920)
      mesh.box(p(2.02,.27*sign),.2,.2,.251,angle,0x6b0e0a)
    }
  }else{
    mesh.box(p(2.84),.78,1.05,.09,angle,0x1753af)
    mesh.box(p(2.96),.62,.64,.091,angle,0xffffff)
    mesh.box(p(2.96),.49,.24,.096,angle,0x161921)
    for(let i=-2;i<=2;i++)mesh.box(p(3.01,i*.09),.071,.09,.10,angle,0xf4f5f5)
  }
}
function makeBlock(i,j,objects,net,light,compact){
  const group=new T.Group(),mesh=batch(),walls=wallBatch(),trees=[],obstacles=spatial(12)
  const lamps=[],random=seed(Math.imul(key(i,j),374761393))
  group.add(terrainTile(i,j,net,light.ground))
  for(const [kind,o] of objects){
    switch(kind){
      case 'crossRail':crossRail(o,mesh,net);break
      case 'panel':panel(mesh,o,net);break
      case 'parked':parked(mesh,o,net);break
      case 'marker':if(o.side.kiosk)foodKiosk(o,mesh,group);else storefront(o,mesh,group);break
      case 'house':{
        building(o,mesh,walls,net,group,lamps,obstacles,compact)
        if(o[4]===106798196||o[4]===altaiId)break
        for(const {side:s,store} of net.shops.get(o[4])||[]){
          const bulb=V(s.x+s.nx*1.9,elevation(s.x,s.z)+2.95,s.z+s.nz*1.9)
          const c=new T.Color(theme(store)[0])
          bulb.tint=[.24+.53*c.r,.19+.46*c.g,.14+.38*c.b]
          bulb.shop=true
          lamps.push(bulb)
        }
        break
      }
      case 'lamp':{
        streetLight(o,mesh)
        const {x,y,z,dx,dz,bulb}=o.pole
        if(o.pole.intensity)lamps.push(bulb)
        if(o.label){
          const text=o.label.replace('улица','ул.').replace('переулок','пер.')
          lettering(group,text,V(x+dz*.2,y+2.96,z-dx*.2),Math.atan2(dz,-dx)-.56,2.5,.55,true)
        }
        break
      }
      case 'rail':rail(o,mesh,net);break
      default:roadSign(o,mesh,kind==='cross')
    }
  }
  for(let k=0;k<164;k++){
    const x=(i+random())*size,z=(j+random())*size
    if(x>44&&x<118&&z>511&&z<568)continue
    const dense=net.wooded(x,z)
    if(!dense&&k>6||compact&&dense&&k>93)continue
    if(net.edge(x,z)<3||net.inHouse(x,z)||net.isWet(x,z)||net.onRail(x,z,4)||net.terrain(x,z).cleared>.2||net.groundShade(x,z)>.01||
      net.supports?.at(x,z).some(b=>hypot(x-b.x,z-b.z)<4))continue
    const h=(dense?7:4)+random()*(dense?11:6)
    trees.push([x,elevation(x,z),z,h,random()*PI,floor(random()*(dense?4:6))])
    obstacles.insert({x,z},x,z,x,z,2)
  }
  forest(group,light.trees,trees)
  walls.build(group,light.facade)
  if(objects.length)group.add(mesh.build(light.props))
  light.world.add(group)
  function dispose(){
    group.removeFromParent()
    group.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.userData.lettering){o.material.map.dispose();o.material.dispose()};o.geometry?.dispose()})
  }
  return {lamps,obstacles,dispose}
}

function halos(scene){
  const tex=haloTexture(),mist=haloTexture(true)
  const pool=Array.from({length:14},()=>[[28,28,.62],[6,6,.77],[18,.32,.65],[28,22,.37]].map(([w,h,alpha],k)=>{
    const mat=new T.SpriteMaterial({map:k===3?mist:tex,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,fog:false})
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
        'diffuseColor.a *= smoothstep(1.5, 6.0, 1.0/gl_FragCoord.w);\n#include <opaque_fragment>')
    }
    const obj=new T.Sprite(mat)
    obj.scale.set(w,h,1);obj.renderOrder=2;scene.add(obj)
    return {obj,alpha}
  }))
  const eye=new T.Vector3()
  return (s,lamps)=>{
    eye.set(s.x,s.y+1.24,s.z)
    for(let i=0;i<pool.length;i++){
      const p=lamps[i],d=p?p.distanceTo(eye):Infinity
      for(let k=0;k<4;k++){
        const {obj,alpha}=pool[i][k]
        obj.visible=d<118&&(!p.shop||k===1)
        if(!obj.visible)continue
        obj.material.color.fromArray(p.tint||[1,.54,.23])
        obj.material.opacity=alpha*min(1,(118-d)/82)*(p.shop?(k===1?.28:0):.82)
        obj.position.copy(p).lerp(eye,min(.15,.47/d))
        if(k===3)obj.position.y-=3.2
      }
    }
  }
}
export function createBlocks(scene,light,net){
  const {cells,collide}=layout(net),cache=new Map(),glow=halos(scene)
  const lamps=[]
  const quality=typeof document!=='undefined'&&document.getElementById('environment')
  function mobile(){
    return quality&&(quality.value==='compact'||quality.value==='auto'&&
      (document.body.classList.contains('touch')||matchMedia('(pointer:coarse)').matches))
  }
  // Reuse tiles while driving. The fog is nearly opaque at 120 m.
  let originX=Infinity,originZ=Infinity
  function update(s){
    const compact=!!mobile()
    if(net.compact!==compact){
      net.compact=compact
      for(const b of cache.values())b.dispose()
      cache.clear();originX=Infinity
    }
    if(hypot(s.x-originX,s.z-originZ)>9){
      originX=s.x;originZ=s.z
      const active=new Set()
      lamps.length=0
      for(let i=floor((s.x-160)/size);i<=floor((s.x+160)/size);i++)
        for(let j=floor((s.z-160)/size);j<=floor((s.z+160)/size);j++){
          if(hypot((i+.5)*size-s.x,(j+.5)*size-s.z)>(compact?139:179))continue
          const id=key(i,j)
          active.add(id)
          if(!cache.has(id))cache.set(id,makeBlock(i,j,cells.get(id)||[],net,light,compact))
          lamps.push(...cache.get(id).lamps)
        }
      for(const [id,block] of cache)if(!active.has(id)){
        block.dispose();cache.delete(id)
      }
    }
    const d=p=>(p.x-s.x)**2+(p.z-s.z)**2
    lamps.sort((a,b)=>d(a)-d(b))
    glow(s,lamps)
    light.update(s,lamps)
  }
  function contact(x,z,r=1){
    const wall=collide(x,z,r)
    if(wall)return wall
    for(const p of net.supports?.at(x,z)||[]){
      const dx=x-p.x,dz=z-p.z,d=hypot(dx,dz)
      if(d<r+.07)return {nx:d?dx/d:1,nz:d?dz/d:0,depth:r+.07-d}
    }
    for(let i=floor((x-2)/size);i<=floor((x+2)/size);i++)
      for(let j=floor((z-2)/size);j<=floor((z+2)/size);j++){
        const block=cache.get(key(i,j))
        if(!block)continue
        for(const tree of block.obstacles.at(x,z)){
          const dx=x-tree.x,dz=z-tree.z,d=hypot(dx,dz)
          if(d<r+.16)return {nx:d?dx/d:1,nz:d?dz/d:0,depth:r+.16-d}
        }
      }
  }
  return {update,lamps,collide:contact}
}
