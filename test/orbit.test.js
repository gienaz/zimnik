import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {orbitInput,chaseCamera} from '../src/orbit.js'
import {Vehicle} from '../src/physics.js'

const ground={terrain:()=>({height:0}),inHouse:()=>false}

test('Orbit can turn a full circle, follow a moving vehicle and reset behind it',()=>{
  const camera=new PerspectiveCamera(),follow=chaseCamera(camera,ground),input=orbitInput()
  const s={x:5,y:0,z:12,heading:0}
  follow(s,input.pose,0)
  const base=camera.position.clone()
  input.rotate(2*Math.PI,0)
  input.update(2)
  follow(s,input.pose,1)
  assert(camera.position.distanceTo(base)<1e-6)
  input.rotate(Math.PI,0)
  input.update(1)
  follow(s,input.pose,1)
  assert(camera.position.z<s.z)
  s.heading=Math.PI/2;s.x=125
  follow(s,input.pose,.016)
  assert(camera.position.x>s.x)
  input.reset()
  follow(s,input.pose,0)
  assert(camera.position.x<s.x)
  assert(Math.abs(camera.position.z-s.z)<1e-5)
})

test('Zoom and pan stay outside the truck and above ground, walls shorten the orbit',()=>{
  const camera=new PerspectiveCamera(),input=orbitInput()
  const s={x:0,y:0,z:0,heading:0}
  const follow=chaseCamera(camera,{...ground,inHouse:(x,z)=>z>4})
  follow(s,input.pose,0)
  assert(camera.position.z<4&&camera.position.z>3)
  input.zoom(.001)
  for(let i=0;i<100;i++){
    input.rotate(.14,Math.sin(i*.12)*.16)
    input.pan(.08,.05*Math.sin(i*.15))
    input.update(.1)
    follow(s,input.pose,.1)
    const {x,y,z}=camera.position
    assert(y>=.22&&(Math.abs(x)>.99||Math.abs(z)>2.34||y>1.77))
    assert(camera.getWorldDirection(new Vector3()).length()>.99)
  }
})

test('Driving without a preference equals explicit aids off, enabling aids changes wheel slip',()=>{
  const a=new Vehicle(),b=new Vehicle(),c=new Vehicle()
  let difference=0
  for(let i=0;i<480;i++){
    const input={gas:1,steer:i>310?.5:0}
    a.step(1/120,input)
    b.step(1/120,{...input,assist:false})
    c.step(1/120,{...input,assist:true})
    difference=Math.max(difference,Math.abs(a.wheelSpin-c.wheelSpin))
  }
  assert.deepEqual(a.snapshot(),b.snapshot())
  assert(difference>.05)
  assert(a.speed>2)
})

