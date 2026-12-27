import * as THREE from 'three'

const V=THREE.Vector3

// One immutable template per primitive. Merge the coincident cap centres
// and the UV seam of the cylinder, but preserve every hard normal boundary.
function primitive(geometry){
  const {position,normal}=geometry.attributes
  const pos=[],norm=[],unique=new Map(),indices=[]
  for(const i of geometry.index.array){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const a=normal.getX(i),b=normal.getY(i),c=normal.getZ(i)
    const key=[x,y,z,a,b,c].map(n=>Math.round(n*1e6)).join(',')
    if(!unique.has(key)){
      unique.set(key,pos.length/3)
      pos.push(x,y,z);norm.push(a,b,c)
    }
    indices.push(unique.get(key))
  }
  return {pos,norm,indices}
}
const boxShape=primitive(new THREE.BoxGeometry(1,1,1))
const poleShape=primitive(new THREE.CylinderGeometry(.5,.5,1,8))

// Per-batch scratch storage. Only tightly sized typed arrays leave build().
export function batch(){
  let pos=new Float32Array(384),norm=new Int16Array(384),rgb=new Float32Array(384)
  let faces=new Uint32Array(576),used=0,count=0,hdr=false
  const up=new V(0,1,0),tmp=new V(),direction=new V(),mid=new V(),scale=new V()
  const q=new THREE.Quaternion(),euler=new THREE.Euler(),tint=new THREE.Color()

  function grow(array){
    const next=new array.constructor(array.length*2)
    next.set(array)
    return next
  }
  function reserve(n,m,color){
    if(used+n>pos.length){pos=grow(pos);norm=grow(norm);rgb=grow(rgb)}
    if(count+m>faces.length)faces=grow(faces)
    if(Array.isArray(color))tint.fromArray(color)
    else tint.set(color)
    if(!hdr&&(tint.r>1||tint.g>1||tint.b>1||tint.r<0||tint.g<0||tint.b<0))hdr=true
  }
  function vertex(p){
    pos[used]=p.x;pos[used+1]=p.y;pos[used+2]=p.z
    rgb[used]=tint.r;rgb[used+1]=tint.g;rgb[used+2]=tint.b
  }
  function normal(n){
    norm[used++]=Math.round(n.x*32767)
    norm[used++]=Math.round(n.y*32767)
    norm[used++]=Math.round(n.z*32767)
  }
  function solid(shape,p,x,y,z,color){
    const offset=used/3
    reserve(shape.pos.length,shape.indices.length,color)
    scale.set(x,y,z)
    for(let i=0;i<shape.pos.length;i+=3){
      vertex(tmp.fromArray(shape.pos,i).multiply(scale).applyQuaternion(q).add(p))
      normal(tmp.fromArray(shape.norm,i).applyQuaternion(q))
    }
    for(let i=0;i<shape.indices.length;i++)faces[count++]=offset+shape.indices[i]
  }
  function box(p,w,h,d,yaw,color,slope=0){
    q.setFromEuler(euler.set(0,-yaw,slope,'YXZ'))
    solid(boxShape,p,w,h,d,color)
  }
  function rod(a,b,diameter,color,round=false){
    direction.subVectors(b,a)
    const h=direction.length()
    q.setFromUnitVectors(up,direction.divideScalar(h||1))
    solid(round?poleShape:boxShape,mid.lerpVectors(a,b,.5),diameter,h,diameter,color)
  }
  function tri(a,b,c,color){
    reserve(9,3,color)
    direction.subVectors(b,a).cross(tmp.subVectors(c,a)).normalize()
    for(const p of [a,b,c]){
      faces[count++]=used/3
      vertex(p);normal(direction)
    }
  }
  function build(material){
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.BufferAttribute(pos.slice(0,used),3))
    geo.setAttribute('normal',new THREE.BufferAttribute(norm.slice(0,used),3,true))
    // Retain full float colour in any batch with lamp or window radiance.
    // Opaque non-emissive tiles fit UNORM16, including the near-black tones.
    const colors=hdr?rgb.slice(0,used):new Uint16Array(used)
    if(!hdr)for(let i=0;i<used;i++)colors[i]=Math.round(rgb[i]*65535)
    geo.setAttribute('pigment',new THREE.BufferAttribute(colors,3,!hdr))
    const index=used/3>=65535?faces.slice(0,count):new Uint16Array(faces.subarray(0,count))
    geo.setIndex(new THREE.BufferAttribute(index,1))
    return new THREE.Mesh(geo,material)
  }
  return {box,rod,build,tri}
}
export function haloTexture(diffuse=false) {
  const n=256, data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)/n-.5,y=(Math.floor(i/n)+.5)/n-.5,r=Math.hypot(x,y)*2;
    const a=diffuse ? .34*Math.max(0,1-r*r)**4
      : Math.max(0,1-r)*(.37*Math.exp(-3*r)+.37*Math.exp(-14*r)+.62*Math.exp(-55*r));
    data.set([255,255,255,Math.round(255*Math.min(1,a))],i*4);
  }
  const tex=new THREE.DataTexture(data,n,n);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.magFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}




