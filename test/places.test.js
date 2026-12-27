import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stores,assignSites} from '../src/world/commercial/sites.js'
import {createNetwork,city} from '../src/world/network.js'
import {createRouter} from '../src/navigation.js'
import {searchSites,clusters,destination} from '../src/places.js'

test('The handset finds chain branches, local slang, spelling variants, categories and addresses',()=>{
  const ids=q=>searchSites(stores,q).map(s=>s.id).sort()
  for(const q of ['пятак','пятерка','пятёрочка','питерочка','пятерочк','пятреочка']){
    assert.deepEqual(ids(q),stores.filter(s=>s.brand==='pyaterochka').map(s=>s.id).sort(),q)
  }
  for(const q of ['КБ','к&б','красное белое','красное и белое']){
    assert.deepEqual(ids(q),stores.filter(s=>s.brand==='kb').map(s=>s.id).sort(),q)
  }
  for(const [q,category] of [['пивнуха','beer'],['пиво','beer'],['разливное','beer'],['шинка','tyres'],['автомойка','wash'],['заправка','fuel']]){
    assert.ok(ids(q).length>0)
    assert.ok(searchSites(stores,q).every(s=>s.category===category))
  }
  assert.equal(searchSites([{category:'hookah'}],'калик').length,1)
  assert.ok(ids('ул. Романова, 32Б').includes('pyaterochka-200242926'))
  assert.ok(!ids('ул. Романова, 32').includes('pyaterochka-200242926'))
})

test('Clustering respects zoom, hidden categories and multiple organisations at one address',()=>{
  const list=[{x:100,z:110,category:'food'},{x:135,z:110,category:'fuel'},{x:135,z:110,category:'food'}]
  const layout=(k,...hide)=>clusters(list,(x,z)=>[x,z],358,640,k,new Set(hide)).map(g=>g.sites.length)
  assert.deepEqual(layout(.15),[3])
  assert.deepEqual(layout(1),[1,2])
  assert.deepEqual(layout(1,'food'),[1])
  assert.deepEqual(layout(1,'food','fuel'),[])
})

test('Every enabled site routes from spawn to its own road approach',t=>{
  const net=createNetwork()
  const entries=structuredClone(stores)
  assignSites(net,entries)
  const plan=createRouter(city.roads,city)
  assert.equal(destination({x:10,z:20}),null)
  assert.equal(new Set(entries.map(s=>s.id)).size,entries.length)
  let total=0
  for(const site of entries){
    if(site.navigationEnabled===false)continue
    const target=destination(site)
    assert.ok(target,site.id)
    assert.deepEqual([target.x,target.z],site.access)
    assert.ok(!net.inHouse(target.x,target.z),site.id)
    const route=plan(net.home,target)
    assert.ok(route?.length>=0,site.id)
    const end=route.points.at(-1)
    assert.ok(Math.hypot(end.x-target.x,end.z-target.z)<.02,site.id)
    total++
  }
  t.diagnostic(total+' drivable destinations')
})
