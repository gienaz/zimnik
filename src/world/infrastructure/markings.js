import * as T from 'three'
import {batch} from '../street.js'
import locations from '../../signLocations.json' with {type:'json'}

// Follow the same diagonal as the metre-grid terrain. Fragmented paint survives
// in patches between wheel tracks. No change to collision or grip.
export function markings(scene,light,net,objects){
  const strips=[]
  const {sin,cos,abs,floor}=Math
  function patch(x,z,angle,width,isStop=false,striped=false){
    const c=cos(angle),s=sin(angle),m=batch()
    function point(u,v){
      const a=x+u*c+v*s,b=z+u*s-v*c,i=floor(a),j=floor(b),r=a-i,t=b-j
      const h=(k,l)=>net.terrain(i+k,j+l).height
      const y=(1-Math.max(r,t))*h(0,0)+Math.min(r,t)*h(1,1)+(r>t?(r-t)*h(1,0):(t-r)*h(0,1))
      return new T.Vector3(a,y+.009,b)
    }
    const count=isStop?1:floor(width/.84)
    for(let i=0;i<count;i++){
      const span=isStop?width-.28:striped?.82:.41
      const start=isStop?-span/2:(i-(count-1)*.5)*.84-span/2
      const length=isStop?.38:3.25,rows=isStop?1:11,cols=isStop?12:2
      for(let row=0;row<rows;row++)for(let k=0;k<cols;k++){
        const u=start+span*k/cols,v=-length/2+row*length/rows
        const wear=sin((u+x)*43.31+(v+z)*71.43)
        if(wear<-.97)continue
        const a=point(u,v),b=point(u+span/cols,v),d=point(u,v+length/rows),e=point(u+span/cols,v+length/rows)
        const color=striped&&i%2?(wear<-.25?0x97865c:0xe3b64c):wear<-.65?0x999586:wear<-.1?0xcbc7b7:0xe6e3d6
        m.tri(a,b,e,color);m.tri(e,d,a,color)
      }
    }
    const mesh=m.build(light.props)
    mesh.visible=false
    strips.push({mesh,x,z})
    scene.add(mesh)
  }
  const done=new Set()
  for(const obj of objects){
    const {kind,source,x,z,heading:a,width}=obj
    if(kind==='crossing'&&!done.has(source)){
      const location=locations.crossings.find(([id])=>id===source)
      if(!location&&source!=='photo-97A')continue
      const p=location?net.nearest(location[1],location[2]):net.nearest(233.7,341.7)
      patch(p.x,p.z,p.heading,p.width-.45)
      done.add(source)
    }
    if(kind==='signal'){
      if(obj.crosswalk){
        const p=obj.crosswalk
        patch(p.x,p.z,p.bearing,width-.4,false,true)
      }
      const offset=width/4+1.22
      patch(x-cos(a)*offset-sin(a)*1.3,z-sin(a)*offset+cos(a)*1.3,a,width/2,true)
    }
  }
  return car=>{
    for(const p of strips)p.mesh.visible=abs(car.x-p.x)<97&&abs(car.z-p.z)<97
  }
}
