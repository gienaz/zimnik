// Metric road graph. Only shared survey points are junctions.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function project(p,a,b){
  const dx=b.x-a.x,dz=b.z-a.z
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz)))
  const x=a.x+t*dx,z=a.z+t*dz
  return {x,z,t,error:Math.hypot(x-p.x,z-p.z)}
}
function describe(path){
  const points=[],turns=[]
  let length=0
  for(const p of path){
    const last=points.at(-1)
    if(last){
      const d=distance(p,last)
      if(d<.001)continue
      length+=d
      last.heading=Math.atan2(p.x-last.x,last.z-p.z)
      last.name=p.via||''
    }
    points.push({x:p.x,z:p.z,d:length})
  }
  for(let i=1;i<points.length-1;i++){
    const p=points[i],delta=p.heading-points[i-1].heading
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta))
    if(Math.abs(angle)>.64)turns.push({...p,icon:angle>0?'↱':'↰',action:angle>0?'Направо':'Налево'})
  }
  return {points,length,turns}
}
export function createRouter(roads,{turns=[],gates=[],crossings=[]}={}){
  const nodes=new Map(),edges=[],rules=new Map()
  const blocked=new Set(gates.map(o=>o.point.join()))
  const rail=new Set(crossings.map(p=>p.join()))
  for(const rule of turns){
    const key=rule.via.join()
    if(!rules.has(key))rules.set(key,[])
    rules.get(key).push(rule)
  }
  function node(x,z){
    const key=x+','+z
    if(!nodes.has(key))nodes.set(key,{x,z,key,links:[]})
    return nodes.get(key)
  }
  let serial=0
  for(const road of roads){
    if(road.closed||['no','private'].includes(road.access))continue
    let a
    for(const [x,z] of road.points){
      const b=node(x,z)
      if(a&&a!==b){
        const factor=road.kind==='track'?2.4:road.kind==='service'?1.7:road.width<6?1.22:1
        const edge={a,b,name:road.name,way:road.id,factor,arcs:[]}
        function arc(from,to){
          const link={id:serial++,from,to,edge,cost:distance(a,b)*factor}
          edge.arcs.push(link);from.links.push(link)
        }
        if(Number(road.oneway)!==-1)arc(a,b)
        if(![true,1,'1','yes'].includes(road.oneway))arc(b,a)
        edges.push(edge)
      }
      a=b
    }
  }
  function snap(p){
    let best
    for(const edge of edges){
      const q=project(p,edge.a,edge.b)
      if(!best||q.error<best.error)best={...q,edge}
    }
    return best
  }
  function allowed(v,incoming,out){
    if(!incoming)return true
    if(blocked.has(v.key))return false
    for(const r of rules.get(v.key)||[]){
      if(r.from!==incoming.edge.way)continue
      if(r.type.startsWith('only_')?out.edge.way!==r.to:
        out.edge.way===r.to&&(r.type!=='no_u_turn'||incoming.from===out.to))return false
    }
    return incoming.from!==out.to||v.links.length===1
  }
  // The incoming arc forms part of the search state. A legal second approach
  // to the same intersection must survive even if the first one was cheaper.
  return function route(from,to){
    const a=snap(from),b=snap(to)
    if(!a||!b)return null
    if(a.edge===b.edge&&a.edge.arcs.some(l=>(b.t-a.t)*(l.from===a.edge.a?1:-1)>=0))
      return describe([a,{...b,via:b.edge.name}])
    const cost=new Float64Array(serial).fill(Infinity),open=[]
    let best=Infinity,finish=null
    function visit(v,g,prev,incoming){
      if(incoming){
        if(cost[incoming.id]<=g)return
        cost[incoming.id]=g
      }
      const item={v,g,f:g+distance(v,b),prev,incoming}
      let low=0,high=open.length
      while(low<high){
        const mid=(low+high)>>1
        if(open[mid].f>item.f)low=mid+1
        else high=mid
      }
      open.splice(low,0,item)
    }
    if(a.t===0||a.t===1)visit(a.t?a.edge.b:a.edge.a,0,null,null)
    else for(const arc of a.edge.arcs)visit(arc.to,distance(a,arc.to)*a.edge.factor,null,arc)
    while(open.length){
      const item=open.pop(),{v,g,f,incoming}=item
      if(f>=best)break
      if(incoming&&g>cost[incoming.id])continue
      if(distance(v,b)<.001){finish=item;break}
      for(const arc of v.links){
        if(!allowed(v,incoming,arc))continue
        const approach=g+(rail.has(v.key)?22:0)
        if(arc.edge===b.edge){
          const end=approach+distance(v,b)*b.edge.factor
          if(end<best){finish=item;best=end}
        }
        visit(arc.to,approach+arc.cost,item,arc)
      }
    }
    if(!finish)return null
    const path=[{...b,via:b.edge.name}]
    for(let p=finish;p;p=p.prev)path.push({x:p.v.x,z:p.v.z,via:p.incoming?.edge.name})
    path.push(a)
    return describe(path.reverse())
  }
}

export function guidance(route,car){
  const {points,length,turns}=route
  const goal=points.at(-1)
  let pos=points[0],error=distance(car,pos),progress=0,heading=pos.heading
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],q=project(car,a,b)
    if(q.error<=error){
      error=q.error;progress=a.d+(b.d-a.d)*q.t;pos=q;heading=a.heading
    }
  }
  const left=length-progress
  const turn=turns.find(t=>t.d>progress+2)
  const info={left,error,pos,progress,arrived:false}
  if(distance(car,goal)<12&&left<18)return {...info,arrived:true,icon:'✓',action:'Вы на месте',next:0}
  if(error>14)return {...info,icon:'↥',action:'На дорогу',next:error}
  if(Math.cos(heading-car.heading)<-.57&&left>10)return {...info,icon:'↶',action:'Разворот',next:0}
  if(turn)return {...info,icon:turn.icon,action:turn.action,name:turn.name,next:turn.d-progress}
  return {...info,icon:'⚑',action:'До цели',next:left}
}
