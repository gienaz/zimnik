import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {nightLighting} from '../src/cabin/night.js'

test('streetlights follow the cab through a turn and leave the inspection lighting intact',()=>{
  const root=new T.Group()
  const mat=new T.MeshStandardMaterial({envMapIntensity:.58})
  root.add(new T.Mesh(new T.PlaneGeometry(),mat))
  const lighting=nightLighting(root)
  const {bulbFlux,bulbLocal,inspection}=lighting.uniforms
  const camera=new T.PerspectiveCamera()
  const lamps=[new T.Vector3(4,6,-4),new T.Vector3(-4,6,60)]
  const update=(inspect=false)=>{
    root.updateMatrixWorld(true)
    lighting.update(camera,lamps,inspect)
  }
  update()
  assert.ok(bulbFlux.value.x>.75)
  assert.equal(bulbFlux.value.y,0)
  const level=bulbFlux.value.x
  root.rotation.y=-Math.PI/2
  update()
  assert.ok(bulbLocal.value[0].distanceTo(new T.Vector3(-4,6,-4))<1e-6)
  assert.equal(bulbFlux.value.x,level)
  root.position.z=-35
  update()
  assert.equal(bulbFlux.value.length(),0)
  assert.ok(mat.envMapIntensity<.001)
  root.position.z=0
  update(true)
  assert.equal(inspection.value,1)
  assert.equal(mat.envMapIntensity,.58)
  assert.equal(bulbFlux.value.length(),0)
  update()
  assert.equal(inspection.value,0)
  assert.equal(bulbFlux.value.x,level)
  assert.ok(mat.envMapIntensity<.01)
})
