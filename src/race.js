// The course follows Kirova eastbound, with a run-out past the finish.
export const length=800
export const drivers={
  vaz:{name:'ВАЗ-2106',color:'#e9664c',reaction:.28,pull:2.47,power:35,top:25.1,shift:.58},
  jetta:{name:'VW Jetta II',color:'#d7e0ed',reaction:.16,pull:2.56,power:37.5,top:27.25,shift:.46}
}
const {abs,cos,sin,hypot,min,max,atan2}=Math
export function course(city){
  const points=city.roads.find(r=>r.name==='улица Кирова'&&r.points.some(p=>p[0]<-800)&&r.points.some(p=>p[0]>100)).points
  let total=0
  const path=points.slice(1).map(([X,Z],i)=>{
    const [x,z]=points[i],size=hypot(X-x,Z-z),start=total
    total+=size
    return {x,z,dx:(X-x)/size,dz:(Z-z)/size,start,end:total}
  })
  const first=path.find(p=>p.x<=-815&&p.x+(p.end-p.start)*p.dx>=-815)
  const origin=first.start+(-815-first.x)/first.dx
  function at(d,side=0){
    const p=path.find(p=>p.end>=d+origin)||path.at(-1)
    const u=d+origin-p.start
    return {x:p.x+p.dx*u-p.dz*side,z:p.z+p.dz*u+p.dx*side,heading:atan2(p.dx,-p.dz)}
  }
  function project(x,z){
    const p=path.find((p,i)=>!path[i+1]||path[i+1].x>x)
    return {distance:p.start-origin+(x-p.x)*p.dx+(z-p.z)*p.dz,side:(z-p.z)*p.dx-(x-p.x)*p.dz}
  }
  return {at,project}
}
export function createSprint(net){
  const track=course(net.city)
  let state=null
  function start(id){
    if(!Object.hasOwn(drivers,id))throw Error('Unknown opponent')
    state={id,time:-3,player:0,speed:0,distance:0,gear:1,shift:0,outside:0,result:null,opponent:track.at(0,-1.74)}
    return track.at(0,1.74)
  }
  function step(dt,car){
    const s=state
    if(!s||s.result)return
    const config=drivers[s.id]
    const lastTime=s.time
    s.time+=dt
    if(abs(s.time)<1e-9)s.time=0
    if(s.time<0)return
    const {distance,side}=track.project(car.x,car.z)
    const prev=s.player,other=s.distance
    s.player=distance
    s.outside=abs(side)>6?s.outside+dt:0
    // A power-limited acceleration curve and discrete interruptions under shifting.
    if(s.time>config.reaction){
      if(s.speed>[0,10.8,18,24.6][s.gear]){
        s.gear++;s.shift=config.shift
      }
      s.shift=max(0,s.shift-dt)
      const a=s.shift?-.21:min(config.pull,config.power/max(1,s.speed))-.00064*s.speed*s.speed
      s.speed=min(config.top,s.speed+dt*a)
      s.distance+=s.speed*dt
    }
    const rival=track.at(s.distance,-1.74+.09*sin(s.time*1.2))
    const bend=track.at(s.distance+3,-1.74)
    rival.heading=atan2(bend.x-rival.x,rival.z-bend.z)
    s.opponent=rival
    // Resolve a side swipe or a rear-end hit in the road frame.
    const along=distance-s.distance,lat=side+1.74-.09*sin(s.time*1.2)
    if(abs(along)<4.23&&abs(lat)<1.74){
      const lateral=1.74-abs(lat)<4.23-abs(along)
      const a=rival.heading+(lateral?Math.PI/2:0)
      const sign=(lateral?lat:along)<0?-1:1
      const nx=sin(a)*sign,nz=-cos(a)*sign
      const depth=lateral?1.74-abs(lat):4.23-abs(along)
      car.x+=nx*depth;car.z+=nz*depth
      if(lateral)car.impact(nx,nz)
      else{
        const relative=car.u-s.speed
        if(sign*relative<0){car.u-=.52*relative;s.speed+=.48*relative}
      }
    }
    if(s.outside>.9||distance< -15||s.time>90){s.result='off';return}
    const finish=(from,to)=>to>=length&&to>from?lastTime+dt*(length-from)/(to-from):Infinity
    const a=abs(side)<=4.35?finish(prev,distance):Infinity,b=finish(other,s.distance)
    if(distance>=length&&a===Infinity){s.result='off';return}
    if(isFinite(a)||isFinite(b)){s.time=min(a,b);s.result=a<=b?'win':'lose'}
  }
  return {get state(){return state},start,step,track,stop(){state=null}}
}
