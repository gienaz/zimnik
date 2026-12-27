import * as T from 'three'

// Single chamfer on each of twelve edges, one small triangle at each corner.
// Keep the face normals dominant to stop flat covers looking inflated.
export function chamfer(w,h,d,r) {
  const size=[w*.5,h*.5,d*.5]
  const b=Math.min(r,...size.map(x=>x*.94))
  if(b<.0011)return new T.BoxGeometry(w,h,d)
  const p=[],n=[],idx=[],uv=[]
  const v=(i,k)=>i*8+k
  const sign=(k,i)=>k&(1<<i)?1:-1
  for(let i=0;i<3;i++)for(let k=0;k<8;k++){
    for(let a=0;a<3;a++){
      p.push(sign(k,a)*(size[a]-(i===a?0:b)))
      n.push(sign(k,a)*(i===a?.99:.096))
    }
    uv.push((1+sign(k,(i+1)%3))/2,(1+sign(k,(i+2)%3))/2)
  }
  const quad=(a,b,c,d)=>idx.push(a,b,c,c,d,a)
  for(let i=0;i<3;i++){
    const j=(i+1)%3,k=(i+2)%3
    for(const a of [0,1<<i]){
      const A=v(i,a),B=v(i,a|1<<j),C=v(i,a|1<<j|1<<k),D=v(i,a|1<<k)
      if(a)quad(A,B,C,D)
      else quad(D,C,B,A)
      for(const b of [0,1<<j]){
        const u=a|b,t=u|1<<k
        if(!!a===!!b)quad(v(i,u),v(j,u),v(j,t),v(i,t))
        else quad(v(i,t),v(j,t),v(j,u),v(i,u))
      }
    }
  }
  for(let k=0;k<8;k++){
    if(sign(k,0)*sign(k,1)*sign(k,2)>0)idx.push(v(0,k),v(1,k),v(2,k))
    else idx.push(v(2,k),v(1,k),v(0,k))
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(idx)
  return geo
}
