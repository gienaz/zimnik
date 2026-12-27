import test from 'node:test'
import assert from 'node:assert/strict'
import {Triangle,Vector3,BufferGeometry,Float32BufferAttribute} from 'three'
import panels from '../src/pickup/panels.json' with {type:'json'}
import {weighted} from '../src/pickup/topology.js'

test('Retopology has rectangular grids with no collapsed or folded quads',()=>{
  for(const [name,mode,,rows] of panels){
    if(mode==='span')assert(rows.every(r=>r[0][0]===0))
    if(mode==='spanRows')assert(rows[0].every(p=>p[0]===0))
    for(let i=1;i<rows.length;i++){
      assert.equal(rows[i].length,rows[0].length)
      for(let j=1;j<rows[i].length;j++){
        const [a,b,c,d]=[rows[i-1][j-1],rows[i-1][j],rows[i][j],rows[i][j-1]].map(p=>new Vector3(...p))
        const left=new Triangle(a,b,c),right=new Triangle(a,c,d)
        const label=name+' '+i+','+j
        assert(Math.min(left.getArea(),right.getArea())>.01,label)
        assert(left.getNormal(new Vector3()).dot(right.getNormal(new Vector3()))>0,label)
      }
    }
  }
})

test('Weighted quad normals preserve the large flat panel against a narrow return',()=>{
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute([0,0,0,1,0,0,1,0,.02,0,1,0,1,1,0,1,1,.02],3))
  weighted(g,3)
  const n=g.attributes.normal
  for(const i of [1,4]){
    assert(n.getZ(i)>.999)
    assert(Math.abs(n.getX(i)+.02)<.001)
  }
})
