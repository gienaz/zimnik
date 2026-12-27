import rawCity from './city.json' with {type:'json'}
import {altaiLot} from './commercial/altaiSite.js'
const city={...rawCity,parking:[...rawCity.parking,altaiLot]}
import dem from './elevation.json' with {type:'json'}
import {indexBumps} from './infrastructure/bumps.js'
export {city}
const {min,max,floor,sqrt,hypot,sin,cos}=Math
const clamp=x=>min(1,max(0,x))
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)}
export function elevation(x,z){
  const {n,step,heights:h}=dem
  const a=min(n-1.001,max(0,x/step+96)),b=min(h.length/n-1.001,max(0,z/step+100))
  const i=floor(a)+floor(b)*n,u=a-floor(a),v=b-floor(b)
  return ((h[i]*(1-u)+h[i+1]*u)*(1-v)+(h[i+n]*(1-u)+h[i+n+1]*u)*v)*.1-250
}
export function contains(points,x,z){
  let inside=false
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const [a,b]=points[i],[c,d]=points[j]
    if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
  }
  return inside
}
const empty=[]
export function spatial(size=24){
  const cells=new Map(),key=(i,j)=>i*65536+j
  function insert(item,x,z,X=x,Z=z,r=0){
    for(let i=floor((min(x,X)-r)/size);i<=floor((max(x,X)+r)/size);i++)
      for(let j=floor((min(z,Z)-r)/size);j<=floor((max(z,Z)+r)/size);j++){
        const k=key(i,j)
        if(!cells.has(k))cells.set(k,[])
        cells.get(k).push(item)
      }
  }
  function polygon(item,points,r=0){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
    insert(item,min(...xs),min(...zs),max(...xs),max(...zs),r)
  }
  return {insert,polygon,at:(x,z)=>cells.get(key(floor(x/size),floor(z/size)))||empty}
}
export function segments(points,callback){
  let start=0
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[X,Z]=points[i]
    const length=hypot(X-x,Z-z)
    if(!length)continue
    callback({x,z,X,Z,dx:(X-x)/length,dz:(Z-z)/length,length,start})
    start+=length
  }
  return start
}
function distance(p,x,z){
  const a=x-p.x,b=z-p.z,u=max(0,min(p.length,a*p.dx+b*p.dz))
  return sqrt((a-u*p.dx)**2+(b-u*p.dz)**2)
}
export function createNetwork(){
  const bumpHeight=indexBumps(spatial(12),terrain)
  const foot=spatial(),plazas=spatial(48),shadows=spatial(12)
  for(const {points} of city.parking)plazas.polygon({points,lot:true},points)
  for(const {kind,points} of city.pathsOnFoot){
    if(kind==='pedestrian'&&points[0].join()===points.at(-1).join())plazas.polygon({points},points)
    else segments(points,p=>foot.insert({...p,r:kind==='path'?.67:1.08},p.x,p.z,p.X,p.Z,2))
  }
  function clearEntry({x,z,nx,nz,access}){
    const length=Math.min(30,hypot(x-access[0],z-access[1]))
    const X=x+nx*length,Z=z+nz*length
    foot.insert({x,z,dx:nx,dz:nz,length,r:2.8},x,z,X,Z,4)
  }
  function shade(x,z,r){
    shadows.insert({x,z,r},x,z,x,z,r+1)
  }
  function groundShade(x,z){
    let amount=0
    for(const p of shadows.at(x,z))amount=max(amount,1-smooth((hypot(x-p.x,z-p.z)-p.r*.54)/(p.r*.9)))
    return amount
  }
  const roads=spatial(24),rails=spatial(24),all=[],houses=spatial(),woods=spatial(64),water=spatial(64)
  for(const road of city.roads)segments(road.points,p=>{
    p.road=road
    all.push(p)
    // Split only for indexing to avoid filling a whole diagonal bounding box.
    for(let d=0;d<p.length;d+=36){
      const e=min(d+36,p.length)
      roads.insert(p,p.x+d*p.dx,p.z+d*p.dz,p.x+e*p.dx,p.z+e*p.dz,15)
    }
  })
  for(const line of city.rails)segments(line,p=>rails.insert(p,p.x,p.z,p.X,p.Z,6))
  for(const h of city.houses)houses.polygon(h,h[0],3)
  for(const g of city.woods)woods.polygon(g,g)
  for(const g of city.water)water.polygon(g,g)
  function closest(x,z,list,byEdge=false){
    let best=Infinity,winner
    for(const p of list){
      const d=distance(p,x,z)-(byEdge?p.road.width*.5:0)
      if(d<best){winner=p;best=d}
    }
    return winner
  }
  function nearest(x,z,local=false){
    const p=closest(x,z,local?roads.at(x,z):all)
    if(!p)return null
    const s=max(0,min(p.length,(x-p.x)*p.dx+(z-p.z)*p.dz))
    return {x:p.x+s*p.dx,z:p.z+s*p.dz,heading:Math.atan2(p.dx,-p.dz),name:p.road.name,dist:distance(p,x,z),width:p.road.width}
  }
  // Some mapped service lanes pass through a depot. Leave the ground floor open.
  const passages=new Set()
  for(const p of all)if(p.road.kind==='service'){
    for(let t=0;t<=p.length+1;t+=1){
      const x=p.x+min(t,p.length)*p.dx,z=p.z+min(t,p.length)*p.dz
      for(const h of houses.at(x,z)){
        if(passages.has(h))continue
        for(const d of [-1.3,0,1.3])if(contains(h[0],x-p.dz*d,z+p.dx*d))passages.add(h)
      }
    }
  }
  const edge=(x,z)=>{
    let d=12
    for(const p of roads.at(x,z))d=min(d,distance(p,x,z)-p.road.width*.5)
    return d
  }
  const inHouse=(x,z)=>houses.at(x,z).some(([g])=>contains(g,x,z))
  const onRail=(x,z,width=2)=>rails.at(x,z).some(p=>distance(p,x,z)<width)
  const isWet=(x,z)=>water.at(x,z).some(g=>contains(g,x,z))
  const wooded=(x,z)=>woods.at(x,z).some(g=>contains(g,x,z))
  function terrain(x,z){
    const p=closest(x,z,roads.at(x,z),true)
    const shoulder=p?min(10,distance(p,x,z)-p.road.width*.5):10
    const ice=shoulder>1?isWet(x,z):sin(x*.036+z*.019)+sin(z*.082-x*.023)>1.88
    const a=shoulder+.16*sin(x*.6+z*.52)+.11*cos(x*.21-z*.83)
    let cleared=0,lot=false
    if(a>-.5){
      for(const path of foot.at(x,z))cleared=max(cleared,1-smooth(distance(path,x,z)-path.r+.43))
      for(const area of plazas.at(x,z))if(contains(area.points,x,z)){cleared=1;lot=!!area.lot;break}
    }
    const bank=smooth((a+.26)/1.65)*(1-smooth((a-1.6)/2.1))*(1-cleared)
    const drift=.42+.095*sin(x*.7+z*.29)+.078*cos(x*.41-z*1.1)+.05*sin(x*2-z*3)
    const frost=.007*sin(x*1.71+z*.89)+.005*cos(z*1.7-x*1.3)+.014*cos(x*.52+z*.45)
    const offset=p?(z-p.z)*p.dx-(x-p.x)*p.dz:0
    const along=p?p.start+(x-p.x)*p.dx+(z-p.z)*p.dz:0
    const tier=p?.road.tier||2
    // Follow the wheel bands of the snow shader and taper at the shoulder.
    const lane=Math.abs(Math.abs(offset+.13*sin(along*.17))-(tier===1?1.76:tier===2?1.42:0))
    const rut=(1-smooth((Math.abs(lane-.745)-.045)/.34))*(1-smooth(a+1))
    const cut=rut*(tier===1?.005:tier===2?.017:.031)
    const height=elevation(x,z)+frost*(tier===1?.48:1)+bank*drift*(tier===1?.8:tier===3?1.16:1)+.12*smooth(a/2.5)-cut
    return {height:height-cleared*.045*smooth(a),edge:a,ice,offset,along,road:p?.road,rut,cleared,lot}
  }
  function sample(x,z){
    const p=terrain(x,z),dx=(terrain(x-.3,z).height-terrain(x+.3,z).height)/.6
    const dz=(terrain(x,z-.3).height-terrain(x,z+.3).height)/.6,k=1/hypot(dx,1,dz)
    const tier=p.road?.tier
    const grip=p.ice||p.edge>0?1:tier===1?1.22:tier===3?.82:1
    const bump=bumpHeight(x,z,p)
    const rolling=p.edge>0||p.ice?1:(tier===1?.88:tier===3?1.24:1)*(1-.1*p.rut)
    return {height:p.height+bump,bump,rolling,surface:p.ice?'ice':p.edge>0&&!p.lot?'deep':'snow',grip,normal:{x:dx*k,y:k,z:dz*k}}
  }
  function street(x,z){
    const list=roads.at(x,z),p=closest(x,z,list)
    if(!p||distance(p,x,z)>p.road.width*.5+7)return ''
    return p.road.name||({track:'Полевая дорога',service:'Проезд'}[p.road.kind]||'')
  }
  // Face north on Partizanskaya, in the right-hand lane by the district administration.
  const home=nearest(18,-18)
  home.x+=1.64*cos(home.heading);home.z+=1.64*sin(home.heading)
  return {passages,sample,terrain,nearest,home,street,edge,wooded,isWet,onRail,inHouse,city,clearEntry,shade,groundShade}
}
