import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createNetwork,city,segments} from '../src/world/network.js'
import {styles,houseStyle,isSmall,isWorkshop} from '../src/world/facades.js'
import {details} from '../src/world/architecture/details.js'
import {contains} from '../src/world/network.js'
import stores from '../src/world/commercial/stores.json' with {type:'json'}

const world=createNetwork()
test('Every driveable way has a winter width, grade and a matching tyre contact',t=>{
  const km=[0,0,0,0],sampled=[false,false,false,false]
  const widths=[null,[8.6,10],[6,6.6],[3,3.4]]
  for(const r of city.roads){
    const k=r.tier
    assert.ok([1,2,3].includes(k))
    assert.ok(r.width>=widths[k][0]&&r.width<=widths[k][1])
    km[k]+=segments(r.points,p=>{
      const x=(p.x+p.X)/2,z=(p.z+p.Z)/2,m=world.terrain(x,z)
      if(m.road!==r||m.ice)return
      assert.equal(world.sample(x,z).grip,[0,1.22,1,.82][k])
      sampled[k]=true
    })/1000
  }
  assert.ok(km[2]>km[3]&&km[3]>km[1])
  assert.ok(sampled.slice(1).every(Boolean))
  assert.equal(world.terrain(world.home.x,world.home.z).road.tier,1)
  t.diagnostic('Kilometres by road class '+km.slice(1).map(n=>n.toFixed(2)))
})
test('The sixteen atlas styles are deterministic and used on the current map',t=>{
  const totals=Array(styles.length).fill(0)
  for(const house of city.houses){
    if(world.passages.has(house)||house[2]==='Вокзал Черепаново')continue
    const g=house[0]
    const area=Math.abs(g.reduce((s,[x,z],i)=>{
      const [a,b]=g[(i+1)%g.length]
      return s+x*b-z*a
    },0))*.5
    const m=houseStyle(house,area)
    assert.deepEqual(m,houseStyle(house,area))
    assert.ok(Number.isInteger(m.paint)&&styles[m.style].palette.includes(m.paint))
    totals[m.style]++
  }
  assert.equal(styles.length,16)
  assert.ok(totals.every(n=>n>0))
  t.diagnostic('Building counts '+totals.join(', '))
})

test('Commercial anchors have evidence and match their building footprints',()=>{
  const houses=new Map(city.houses.map(h=>[h[4],h[0]]))
  assert.equal(new Set(stores.map(s=>s.id)).size,stores.length)
  for(const s of stores){
    assert.ok(s.name&&s.address&&s.verificationStatus&&s.references.length,s.id)
    assert.ok(Number.isFinite(s.x)&&Number.isFinite(s.z),s.id)
    if(s.buildingId)assert.ok(contains(houses.get(s.buildingId),s.x,s.z),s.id)
  }
})

test('Yard detail geometry stays finite and compact mode preserves fence collisions',()=>{
  const points=[],mesh={
    box:(a,w,h,d)=>{assert.ok(w>0&&h>0&&d>0);points.push(a)},
    rod:(a,b)=>points.push(a,b),tri:(a,b,c)=>points.push(a,b,c)
  }
  const front={x:10,z:20,nx:0,nz:1,len:14,street:{width:6,dist:13}}
  let count=0
  for(let style=0;style<styles.length;style++){
    if(isWorkshop(style))continue
    for(let variant=0;variant<24;variant++){
      const h=[null,2,'',style,1,'Романова, '+['12345','67890','4А/2','3В','32Б'][variant%5]]
      const net={terrain:()=>({height:.03}),edge:(x,z)=>z>24&&x<10?0:3,inHouse:()=>false,onRail:()=>false}
      function render(compact){
        const supports=[]
        const obstacles={insert:q=>{assert.ok(net.edge(q.x,q.z)>1.9);supports.push(q)}}
        details({mesh,front,base:.24,top:6.68,style,choice:variant/24,h,net,small:isSmall(style),obstacles,compact})
        count+=supports.length
        return supports
      }
      assert.deepEqual(render(true),render(false))
    }
  }
  assert.ok(count>0&&points.length>0)
  assert.ok(points.every(p=>Number.isFinite(p.x+p.y+p.z)))
})
