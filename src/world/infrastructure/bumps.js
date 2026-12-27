// traffic_calming=bump from OpenStreetMap. The shape and winter finish are estimates.
// Local u runs across the carriageway, v along it. Keep one profile for tyres and geometry.
import * as T from 'three'
import bumps from './speedBumps.json' with {type:'json'}
export {bumps}

export function profile(b,u,v){
  const side=b.width*.5-Math.abs(u), t=2*Math.abs(v)/b.length
  if(side<=0||t>=1)return 0
  const ramp=b.type==='raised'?Math.max(0,(t-.56)/.44):t
  const section=b.type==='asphalt'?1-t*t:.5+.5*Math.cos(Math.PI*ramp)
  const damage=b.type==='damaged'?Math.min(1,Math.max(0,(Math.abs(u-.68)-.19)*12)):1
  return b.height*section*damage*Math.min(1,side/.14)
}

export function indexBumps(grid,terrain){
  const surface=roadGrid(terrain)
  for(const b of bumps){
    const cos=Math.cos(b.heading),sin=Math.sin(b.heading)
    grid.insert({b,cos,sin},b.x,b.z,b.x,b.z,.5*Math.hypot(b.width,b.length)+1.5)
  }
  return (x,z,p)=>{
    let height=0,blend=0
    for(const {b,cos,sin} of grid.at(x,z)){
      const a=x-b.x,d=z-b.z
      const u=a*cos+d*sin,v=a*sin-d*cos
      height=Math.max(height,profile(b,u,v))
      blend=Math.max(blend,Math.min(1,1+b.width*.5-Math.abs(u),1+b.length*.5-Math.abs(v)))
    }
    // Match the rendered 1 m road grid under the high-resolution mesh, fading
    // back to continuous terrain over one metre outside the obstacle.
    if(blend>0)p.height+=(surface(x,z)-p.height)*blend
    return height
  }
}

// Follow the same diagonal as terrainTile. The road is drawn on a 1 m grid, too
// coarse to bake the profile into the base mesh without broadening it.
function roadGrid(terrain){
  const cache=new Map()
  function at(x,z){
    const key=x*65536+z
    if(!cache.has(key))cache.set(key,terrain(x,z).height)
    return cache.get(key)
  }
  return (x,z)=>{
    const i=Math.floor(x),j=Math.floor(z),a=x-i,d=z-j
    return (1-Math.max(a,d))*at(i,j)+Math.min(a,d)*at(i+1,j+1)+
      Math.abs(a-d)*(a>d?at(i+1,j):at(i,j+1))
  }
}

export function createBumps(scene,light,network){
  const surface=roadGrid(network.terrain)
  for(const b of bumps){
    const c=Math.cos(b.heading),s=Math.sin(b.heading)
    const pos=[],rgb=[],uv=[],idx=[]
    const modules=Math.max(1,Math.round(b.width/.48)),rows=20
    const rubber=['rubber','damaged'].includes(b.type)
    function point(u,v,tint){
      const x=b.x+u*c+v*s,z=b.z+u*s-v*c
      pos.push(x,surface(x,z)+profile(b,u,v)+.002,z)
      rgb.push(...tint)
      uv.push(u,v)
    }
    // Subdivide the bolted elements, leaving narrow recessed joints and worn inserts.
    for(let i=0;i<modules;i++){
      const start=(i/modules-.5)*b.width,w=b.width/modules
      const divisions=[0,.045,.19,.50,.81,.955,1]
      for(let k=0;k<divisions.length-1;k++){
        const u=start+divisions[k]*w,U=start+divisions[k+1]*w
        for(let j=0;j<rows;j++){
          const v=b.length*(j/rows-.5),V=b.length*((j+1)/rows-.5)
          const insert=k>=2&&k<=3&&((j>=3&&j<=6)||(j>=13&&j<=16))
          const edge=k===0||k===5
          const worn=.8+.18*Math.sin(i*56+j*.91+k*3.2)
          const drift=Math.min(.88,(b.snow??.16)*(.62+.4*Math.cos(i*3.7+j*.32)+1.2*Math.abs(u*2/b.width)**5))
          const color=rubber?(edge?[.019,.018,.018]:insert?[.98,.59,.038]:[.049,.048,.046]):
            (b.type==='raised'&&i%2?[.9,.9,.86]:[.18,.19,.21])
          const tint=color.map(value=>value*worn*(1-drift)+drift*.67)
          const l=pos.length/3
          point(u,v,tint);point(U,v,tint);point(U,V,tint);point(u,V,tint)
          idx.push(l,l+1,l+2,l,l+2,l+3)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('pigment',new T.Float32BufferAttribute(rgb,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,light.props)
    mesh.name=b.id
    mesh.userData.id=b.id
    scene.add(mesh)
  }
}
