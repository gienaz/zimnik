import test from 'node:test'
import assert from 'node:assert/strict'
import {createRouter,guidance} from '../src/navigation.js'
import {createNetwork} from '../src/world/network.js'

const roads=[
  {name:'Северная',points:[[0,100],[0,0]]},
  {name:'Мостовая',points:[[0,0],[120,0]]},
  {name:'Набережная',points:[[120,0],[120,-100]]},
  {name:'Остров',points:[[180,0],[200,0]]}
]
const plan=createRouter(roads),car={x:2,z:80,heading:0},goal={x:120,z:-50}
test('A route joins actual streets, snaps mid-block and supports both directions',()=>{
  const path=plan(car,goal)
  assert.equal(path.length,250)
  assert.equal(plan(goal,car).length,250)
  assert.equal(plan(car,{x:1,z:40}).length,40)
  assert.equal(plan(car,{x:187,z:0}),null)
  assert.ok(guidance(plan(car,car),car).arrived)
})
test('Navigator tracks turns, a missed turn, a U-turn and arrival',()=>{
  const path=plan(car,goal),start=guidance(path,car)
  assert.deepEqual([start.action,start.next,start.name],['Направо',80,'Мостовая'])
  const mid=guidance(path,{x:40,z:1,heading:Math.PI/2})
  assert.deepEqual([mid.action,mid.next,mid.left],['Налево',80,130])
  assert.equal(guidance(path,{...car,heading:Math.PI}).action,'Разворот')
  assert.equal(guidance(path,{...car,z:-24}).action,'На дорогу')
  assert.ok(guidance(path,{...goal,heading:0}).arrived)
})
test('Station and petrol station are reachable from the actual spawn',()=>{
  const {city,home}=createNetwork(),route=createRouter(city.roads)
  for(const name of ['Вокзал Черепаново','Газпромнефть']){
    const place=city.places.find(p=>p.name===name),path=route(home,place)
    assert.ok(path.length>500&&path.length<8000)
    assert.ok(path.turns.length)
    const p=path.points.at(-1)
    assert.ok(Math.hypot(p.x-place.x,p.z-place.z)<45)
    if(name.startsWith('Вокзал'))assert.equal(path.turns[0].name,'Интернациональная улица')
  }
})
