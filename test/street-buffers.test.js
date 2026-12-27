import * as T from 'three'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createBlocks} from '../src/world/blocks.js'
import {createNetwork} from '../src/world/network.js'
import {batch} from '../src/world/street.js'

test('Measure buffers on actual streamed Partizanskaya blocks without a GL context',t=>{
  const net=createNetwork()
  const context=new Proxy({},{get:(_,k)=>k==='measureText'?()=>({width:123}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}})
  globalThis.document={getElementById:()=>null,createElement:()=>({getContext:()=>context})}
  try{
    const world=new T.Group(),props=new T.MeshBasicMaterial()
    const light={world,props,ground:new T.MeshBasicMaterial(),facade:new T.MeshBasicMaterial(),trees:new T.MeshBasicMaterial(),update(){}}
    const blocks=createBlocks(new T.Scene(),light,net)
    const start=performance.now()
    blocks.update({...net.home,y:0})
    const ms=performance.now()-start
    let bytes=0,vertices=0,triangles=0,meshCount=0
    world.traverse(o=>{
      if(o.material!==props||!o.geometry?.attributes.pigment)return
      const {attributes,index}=o.geometry
      vertices+=attributes.position.count
      bytes+=Object.values(attributes).reduce((sum,a)=>sum+a.array.byteLength,0)+(index?.array.byteLength||0)
      triangles+=(index?.count??attributes.position.count)/3
      meshCount++
    })
    const expanded=triangles*3*36
    t.diagnostic(JSON.stringify({ms,meshCount,vertices,triangles,bytes,expanded}))
    assert.ok(meshCount>0&&triangles>0)
    assert.ok(bytes<expanded*.8)
  }finally{delete globalThis.document}
})

test('Reindexed box and cylinder keep original triangles, normals and high dynamic range paint',()=>{
  const batcher=batch()
  const centre=new T.Vector3(17,4,6)
  const a=new T.Vector3(3,1,-7),b=new T.Vector3(6,5,-9)
  batcher.box(centre,2,3,1.15,.6,[2.6,.55,14],-.1)
  batcher.rod(a,b,.27,0x575815,true)
  const box=new T.BoxGeometry(1,1,1).toNonIndexed()
  const pole=new T.CylinderGeometry(.5,.5,1,8).toNonIndexed()
  const poses=[
    [box,new T.Quaternion().setFromEuler(new T.Euler(0,-.6,-.1,'YXZ')),centre,new T.Vector3(2,3,1.15)],
    [pole,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize()),a.clone().lerp(b,.5),new T.Vector3(.27,a.distanceTo(b),.27)]
  ]
  const {attributes,index}=batcher.build().geometry
  let offset=0
  for(const [shape,q,position,scale] of poses){
    for(let i=0;i<shape.attributes.position.count;i++){
      const j=index.getX(offset++)
      const expected=new T.Vector3().fromBufferAttribute(shape.attributes.position,i).multiply(scale).applyQuaternion(q).add(position)
      const actual=new T.Vector3().fromBufferAttribute(attributes.position,j)
      assert.ok(expected.distanceTo(actual)<1e-5)
      const n=new T.Vector3().fromBufferAttribute(shape.attributes.normal,i).applyQuaternion(q)
      assert.ok(n.distanceTo(new T.Vector3().fromBufferAttribute(attributes.normal,j))<.00004)
    }
  }
  assert.equal(index.count,offset)
  assert.equal(attributes.pigment.getZ(0),14)
  assert.equal(attributes.pigment.getX(0),Math.fround(2.6))
  assert.ok(index.array instanceof Uint16Array)
})
test('Large blocks switch to 32-bit indices without clipping dark colours',()=>{
  const mesh=batch(),p=new T.Vector3()
  for(let i=0;i<2800;i++)mesh.box(p,1,1,1,0,0x171b19)
  const {index,attributes}=mesh.build().geometry
  assert.ok(index.array instanceof Uint32Array)
  assert.ok(index.getX(index.count-1)>65535)
  assert.ok(Math.abs(attributes.pigment.getX(0)-new T.Color(0x171b19).r)<1/65535)
})
