import assert from 'node:assert/strict'
import test from 'node:test'
import {createNetwork} from '../src/world/network.js'
import {roadsideLayout,signalPhase} from '../src/roadside.js'

test('All mapped junctions have signals on the shoulders, at the correct OSM nodes',()=>{
  const net=createNetwork(),layout=roadsideLayout(net)
  const signals=layout.filter(p=>p.kind==='signal')
  assert.deepEqual([...new Set(signals.map(p=>p.source))],[300509261,748741866,1105800308,1204233141])
  assert.equal(signals.length,15)
  assert.equal(layout.filter(p=>p.kind==='crossing').length,22)
  const cluster=layout.filter(p=>p.id.startsWith('romanova-'))
  assert.equal(cluster.length,8)
  assert.ok(cluster.every(p=>p.reverse.code==='5.19.2'&&p.coordinateStatus==='estimated'))
  assert.equal(signals.filter(s=>s.crosswalk&&s.crown).length,4)
  assert.deepEqual(cluster.find(p=>p.id==='romanova-E-out').plates,[{code:'3.24',limit:40},{code:'3.27'}])
  assert.equal(layout.filter(p=>p.kind==='direction').length,4)
  assert.equal(layout.filter(p=>p.kind==='speed').length,7)
  for(const p of layout){
    assert.ok(net.edge(p.x,p.z)>.5)
    assert.ok(!net.inHouse(p.x,p.z))
    assert.ok(Number.isFinite(p.heading+p.x+p.y+p.z))
  }
})
test('A full signal cycle has no conflicting permissive phases',()=>{
  const phases=new Set()
  for(let i=0;i<580;i++){
    const a=signalPhase(i/10,0),b=signalPhase(i/10,1)
    phases.add(a)
    assert.ok(a==='red'||b==='red')
    assert.equal(a,signalPhase(i/10+58,0))
  }
  assert.equal(phases.size,5)
})
