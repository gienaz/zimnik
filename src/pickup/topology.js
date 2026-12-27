import * as T from 'three'
import panels from './panels.json' with {type:'json'}

// Compute *one* normal per quad before choosing the rendering diagonal.
// Area × corner angle lets broad stamped steel dominate the narrow support
// loops. Separate patches preserve intentional breaks at folded edges.
export function weighted(g,columns){
  const pos=g.attributes.position
  const normals=new Float32Array(pos.count*3)
  const corners=Array.from({length:4},()=>new T.Vector3())
  const u=new T.Vector3(),v=new T.Vector3(),area=new T.Vector3()
  const ids=[0,0,0,0]
  for(let i=columns+1;i<pos.count;i++){
    if(i%columns===0)continue
    ids[0]=i-columns-1;ids[1]=i-columns;ids[2]=i;ids[3]=i-1
    for(let j=0;j<4;j++)corners[j].fromBufferAttribute(pos,ids[j])
    area.crossVectors(u.subVectors(corners[2],corners[0]),v.subVectors(corners[3],corners[1]))
    for(let j=0;j<4;j++){
      u.subVectors(corners[(j+1)%4],corners[j])
      v.subVectors(corners[(j+3)%4],corners[j])
      const angle=u.angleTo(v),k=3*ids[j]
      normals[k]+=area.x*angle
      normals[k+1]+=area.y*angle
      normals[k+2]+=area.z*angle
    }
  }
  // Merge the two copies of each vertex at a lathe seam. Their texture
  // coordinates may differ, their reflections must meet exactly.
  for(let i=0;i<pos.count;i+=columns){
    const j=i+columns-1
    if(u.fromBufferAttribute(pos,i).distanceToSquared(v.fromBufferAttribute(pos,j))>1e-14)continue
    for(let k=0;k<3;k++){
      const sum=normals[3*i+k]+normals[3*j+k]
      normals[3*i+k]=normals[3*j+k]=sum
    }
  }
  g.setAttribute('normal',new T.BufferAttribute(normals,3))
  g.normalizeNormals()
}

const flip=([x,y,z])=>[-x,y,z]
const mirror=row=>[...row.slice(1).reverse().map(flip),...row]
// The scan is a van. Shape only the pickup panels, before weighting their
// normals. Preserve the door seam, wheel centres, inner tubs and cab posts.
const platform=new Set(['Rear rolled lip','Rear rolled lip liner','Bed foot','Bed rear quarter',
  'Pickup stampings','Bed sill infill','Sill extension','Cab to box','Bed return'])
function bedPoint([x,y,z]){
  const width=33*T.MathUtils.smoothstep(z,285,1890)*T.MathUtils.smoothstep(x,555,690)
  const drop=46*T.MathUtils.smoothstep(z,285,475)*T.MathUtils.smoothstep(y,739,992)
  return [(x+width)*.001,(y-drop)*.001,z*.001]
}
export function buildPanels(b,glass=false){
  for(const [name,mode,mat,points] of panels){
    if((mat==='glass')!==glass)continue
    const rows=points.map(row=>row.map(platform.has(name)?bedPoint:([x,y,z])=>[x*.001,y*.001,z*.001]))
    const render=grid=>b.grid(grid,mat==='black'?0x1a191b:0xe2e3e2,glass?'paint':mat)
    if(mode==='span')render(rows.map(mirror))
    else if(mode==='spanRows')render([...rows.slice(1).reverse().map(r=>r.map(flip)),...rows])
    else {
      render(rows)
      render(rows.slice().reverse().map(r=>r.map(flip)))
    }
  }
}
