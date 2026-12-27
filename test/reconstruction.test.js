import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {city,createNetwork} from '../src/world/network.js'
import {createRouter} from '../src/navigation.js'
import {applyChanges,groups,validate} from '../src/world/changes.js'
import {createBlocks} from '../src/world/blocks.js'
import {createRoadside} from '../src/roadside.js'
import {stores} from '../src/world/commercial/sites.js'
import coverage from '../src/world/research/coverage.json' with {type:'json'}

test('Directed edges obey the travel direction at both virtual points',()=>{
  const r={id:3,points:[[0,0],[100,0]],oneway:1}
  const a={x:20,z:0},b={x:80,z:0}
  for(const rev of [true,false]){
    const plan=createRouter([{...r,oneway:rev?-1:1}])
    assert.equal(plan(rev?b:a,rev?a:b).length,60)
    assert.equal(plan(rev?a:b,rev?b:a),null)
  }
  const loop=createRouter([r,{points:[[100,0],[100,10],[0,10],[0,0]]}])
  assert.equal(loop(b,a).length,160)
})
test('Turn restrictions apply only to the specified approach and gates block through travel',()=>{
  const a={x:0,z:10},b={x:-10,z:0}
  const roads=[{id:1,points:[[0,10],[0,0]]},{id:2,points:[[0,0],[-10,0]]},
    {id:3,points:[[0,10],[20,10],[20,0],[0,0]]},{id:4,points:[[0,10],[-10,0]],access:'private'}]
  const turns=[{from:1,to:2,type:'no_left_turn',via:[0,0]}]
  assert.equal(createRouter(roads)(a,b).length,20)
  assert.equal(createRouter(roads,{turns})(a,b).length,60)
  assert.equal(createRouter(roads,{turns})(b,a).length,20)
  assert.equal(createRouter(roads,{gates:[{point:[0,0]}]})(a,b),null)
})
test('The offline grid is indexed by 250 m tiles and known sources have stable IDs',()=>{
  assert.equal(coverage.size,250)
  assert.equal(coverage.cells.length,coverage.total)
  assert.equal(new Set(coverage.cells.map(c=>c.id)).size,coverage.total)
  assert.equal(new Set(coverage.cells.flatMap(c=>c.streets)).size,123)
  assert.equal(city.turns.length,21)
  assert.equal(city.houses.find(h=>h[4]===106798196)[1],2)
  const n=createNetwork(),scene=new Scene()
  createRoadside(scene,{},n)
  const blocks=createBlocks(scene,{},n)
  for(const [k,list] of Object.entries(groups))assert.equal(new Set(list.map(e=>e.id)).size,list.length,k)
  assert.equal(groups.lamp.length,coverage.lamps)
  for(const entry of stores)assert.ok(!blocks.collide(...entry.access,.94),entry.id)
})
test('Local overrides run before spatial indexing, retain evidence and reject invalid profiles',()=>{
  assert.throws(()=>validate([{id:'broken',kind:'bump',x:0,z:0,width:6,height:2,length:1}]))
  assert.throws(()=>validate([{id:'invalid',kind:'sign',x:12,z:4,code:'6.9.1'}]))
  const site=stores.find(s=>s.brand==='kb')
  const orig=site.references
  const rows=[
    {id:site.id,kind:'store',name:site.name,x:site.x,z:site.z,signage:'Тест',parkingEntrance:[235,-417]},
    {id:'demo',kind:'lamp',x:101,z:-7,heading:0,height:6,intensity:0,temperature:'warm'},
    {id:'qa',kind:'bump',x:101,z:-7,heading:0,width:5,height:.09,length:2,type:'asphalt'}
  ]
  applyChanges(validate(rows))
  const n=createNetwork()
  createBlocks(new Scene(),{},n)
  assert.equal(groups.lamp.find(l=>l.id==='demo').intensity,0)
  assert.equal(n.sample(101,-7).bump,.09)
  assert.equal(site.signage,'Тест')
  assert.deepEqual(site.references,orig)
  assert.equal(site.accessStatus,'parkingEntrance')
  assert.ok(Math.hypot(site.access[0]-235,site.access[1]+417)<2)
})
