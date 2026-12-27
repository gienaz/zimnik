import test from 'node:test'
import assert from 'node:assert/strict'
import {city,createNetwork,elevation,segments} from '../src/world/network.js'
import {createBlocks} from '../src/world/blocks.js'
import {Vehicle} from '../src/physics.js'
import {keyFrame} from '../src/demo.js'

const net=createNetwork()
const blocks=createBlocks({add(){}},{},net)
test('Cherepanovo town node, street and railway landmarks in metre coordinates',()=>{
  assert.equal(net.home.name,'Партизанская улица')
  assert.equal(net.nearest(-117,0).name,'улица Кирова')
  const station=city.places.find(p=>p.name==='Вокзал Черепаново')
  const p=net.nearest(station.x,station.z)
  assert.equal(p.name,'Вокзальная улица')
  assert.ok(p.dist<40)
  assert.ok(city.rails.length>=70&&city.crossings.length>=10)
  assert.ok(city.houses.length>5500)
  assert.ok(net.inHouse(443,-398))
  assert.ok(blocks.collide(435,-397,1))
  assert.ok(elevation(0,0)!==elevation(1200,1200))
})
test('mapped road centre lines have continuous snow or ice and clear a car',t=>{
  let count=0,length=0
  for(const road of city.roads)length+=segments(road.points,p=>{
    for(let s=0;s<p.length;s+=1){
      const x=p.x+s*p.dx,z=p.z+s*p.dz
      const sample=net.terrain(x,z)
      assert.ok(Number.isFinite(sample.height)&&sample.edge<0)
      assert.ok(!blocks.collide(x,z,.94),road.name+' '+x+', '+z)
      count++
    }
  })
  assert.ok(length>250000)
  t.diagnostic(count+' points, '+length.toFixed(1)+' m')
})
test('the demo drives from the district administration to Zhukova',()=>{
  const car=new Vehicle(net.sample)
  car.reset(net.home.x,net.home.z,net.home.heading)
  for(let i=0;i<16*120;i++){
    car.step(1/120,keyFrame(i/120))
    assert.ok(!blocks.collide(car.x,car.z,.94))
    assert.ok(net.edge(car.x,car.z)<0)
  }
  assert.ok(Math.hypot(car.x-30,car.z+195)<8)
})

