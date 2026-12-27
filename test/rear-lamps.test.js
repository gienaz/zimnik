import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {rearLampPressings,rearLamps} from '../src/pickup/optics.js'

test('Clear rear units mirror three sockets, a narrow passive reflector and four screws',()=>{
  const lamps=new Group(),bulbs=[],reflectors=[],screws=[]
  rearLamps(lamps)
  rearLampPressings({
    box(x,y,z,w,h,depth,r,color,kind){
      if(kind==='lens'&&h>.08)reflectors.push(x)
    },
    grid(){},
    deposit(g){
      if(g.type==='CircleGeometry'&&g.parameters.radius<.004){
        g.computeBoundingBox()
        screws.push((g.boundingBox.max.x+g.boundingBox.min.x)/2)
      }
      if(g.type==='SphereGeometry'){
        g.computeBoundingBox()
        bulbs.push((g.boundingBox.max.x+g.boundingBox.min.x)/2)
      }
      g.dispose()
    }
  })
  const lens=lamps.getObjectByName('Clear rear lenses')
  const {position,uv}=lens.geometry.attributes
  assert(lens.material.transparent)
  for(const side of [-1,1]){
    const xs=bulbs.map(x=>x*side).filter(x=>x>0).sort((a,b)=>a-b)
    assert.equal(xs.length,3)
    const edges=[]
    for(let i=0;i<position.count;i++){
      const x=position.getX(i)*side
      if(x>0&&Math.abs(uv.getX(i)-Math.round(uv.getX(i)))<.00001)edges.push(x)
    }
    const min=Math.min(...edges),width=Math.max(...edges)-min
    const norm=x=>(x-min)/width
    const centres=[.127,.403,.864]
    for(const [i,x] of xs.entries())assert(Math.abs(norm(x)-centres[i])<.001)
    const mirrored=arr=>arr.map(x=>x*side).filter(x=>x>0).map(norm).sort((a,b)=>a-b)
    const passive=mirrored(reflectors)
    assert.equal(passive.length,1)
    assert(Math.abs(passive[0]-.64)<.001)
    const bolts=mirrored(screws)
    assert.equal(bolts.length,4)
    for(const [i,x] of bolts.entries())assert(Math.abs(x-[.022,.28,.738,.977][i])<.001)
  }
})

test('Reverse, running light, brake and signed indicator have independent circuits',()=>{
  const parent=new Group(),update=rearLamps(parent)
  const shader={uniforms:{},vertexShader:'',fragmentShader:''}
  parent.children[0].material.onBeforeCompile(shader)
  const {value:v}=shader.uniforms.drive
  update({gear:1,braking:0},{})
  assert(v.x===0&&v.y>0&&v.z===0&&v.w===0)
  const running=v.y
  update({gear:1,braking:1},{turnSignal:-1})
  assert(v.x===0&&v.y===running&&v.z>running&&v.w<0)
  update({gear:-1,braking:0},{turnSignal:1})
  assert(v.x>0&&v.y===running&&v.z===0&&v.w>0)
  update({gear:-1,braking:1})
  assert(v.x>0&&v.y===running&&v.z>0&&v.w===0)
})
