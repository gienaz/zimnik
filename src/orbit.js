import {Vector3} from 'three'

const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
const defaults={yaw:0,pitch:.255,radius:6.4,x:0,y:1.08,z:0}

export function orbitInput(){
  const target={...defaults},pose={...defaults}
  function reset(){Object.assign(target,defaults);Object.assign(pose,defaults)}
  function rotate(dx,dy){
    target.yaw-=dx
    target.pitch=clamp(target.pitch+dy,-.25,1.46)
  }
  function zoom(scale){target.radius=clamp(target.radius*scale,.95,12)}
  function pan(dx,dy){
    const s=target.radius*.86
    target.x=clamp(target.x-s*Math.cos(target.yaw)*dx,-.71,.71)
    target.z=clamp(target.z+s*Math.sin(target.yaw)*dx,-1.95,1.95)
    target.y=clamp(target.y+s*dy,.32,1.52)
  }
  function update(dt){
    const k=1-Math.exp(-22*dt)
    for(const key in target)pose[key]+=(target[key]-pose[key])*k
  }
  return {pose,rotate,pan,zoom,reset,update}
}

// Work in the horizontal frame of the truck. Body roll/pitch still move the
// suspension and bodywork but must not swing the entire chase camera around.
export function chaseCamera(camera,world){
  const target=new Vector3(),ray=new Vector3()
  let previous=Infinity
  return function follow(s,pose,dt){
    const {yaw,pitch,x,y,z,radius}=pose
    const c=Math.cos(s.heading),h=Math.sin(s.heading)
    target.set(s.x+c*x-h*z,s.y+y,s.z+h*x+c*z)
    const dx=Math.sin(yaw)*Math.cos(pitch),dz=Math.cos(yaw)*Math.cos(pitch),dy=Math.sin(pitch)
    ray.set(c*dx-h*dz,dy,h*dx+c*dz)
    // Distance to the exit face of the local vehicle envelope. This lets
    // the lens get closer to a door than to a bumper without crossing it.
    const exit=(p,d,lo,hi)=>Math.abs(d)<1e-6?Infinity:((d>0?hi:lo)-p)/d
    const near=Math.min(exit(x,dx,-.99,.99),exit(z,dz,-2.33,2.34),dy>0?exit(y,dy,0,1.77):Infinity)+.21
    const desired=Math.max(near,radius)
    let reach=desired
    // Retract at solid façades. Ease back out after clearing the corner.
    for(let d=.4;d<=desired+.24;d+=.24){
      if(world.inHouse(target.x+ray.x*d,target.z+ray.z*d)){
        reach=Math.max(near,d-.38)
        break
      }
    }
    if(previous<reach&&dt>0)reach=previous+(reach-previous)*(1-Math.exp(-12*dt))
    previous=Math.max(near,reach)
    camera.position.copy(target).addScaledVector(ray,previous)
    const p=camera.position
    p.y=Math.max(p.y,world.terrain(p.x,p.z).height+.22)
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }
}

