import {city} from './network.js'
import {stores} from './commercial/sites.js'
import {bumps} from './infrastructure/bumps.js'
import {editableSigns} from '../roadside.js'
import {kinds} from './infrastructure/atlas.js'
import base from './overrides.json' with {type:'json'}

export const storageKey='zimnik.city.v1'
export const lamps=[]
export const changes=new Map()
export const buildings=city.houses.map(h=>{
  const g=h[0],mean=i=>g.reduce((sum,p)=>sum+p[i],0)/g.length
  return {id:'building-'+h[4],x:mean(0),z:mean(1),heading:0,scale:1,style:h[3],floors:h[1],name:h[2],address:h[5],verificationStatus:'GIS',h}
})
export const groups={building:buildings,sign:editableSigns,bump:bumps,store:stores,lamp:lamps}
export function validate(rows){
  if(!Array.isArray(rows)||rows.length>20000)throw Error('Ожидается массив правок')
  return rows.map(r=>{
    if(!r||!Object.hasOwn(groups,r.kind)||typeof r.id!=='string'||!r.id||
      !Number.isFinite(r.x)||!Number.isFinite(r.z)||Math.abs(r.x)>8000||Math.abs(r.z)>8000)
      throw Error('Проверьте тип, ID и координаты')
    const obj={kind:r.kind,id:r.id,x:r.x,z:r.z}
    if(typeof r.evidence==='string')obj.evidence=r.evidence.trim().slice(0,2048)
    if(r.observed){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(r.observed)||!Number.isFinite(Date.parse(r.observed))||
        new Date(r.observed).toISOString().slice(0,10)!==r.observed)throw Error('Проверьте дату съёмки')
      obj.observed=r.observed
    }
    if(['estimated','map','photo','survey'].includes(r.precision))obj.precision=r.precision
    for(const [field,min,max] of [['heading',-100,100],['scale',.2,4],['height',.01,15],['width',.4,18],['length',.2,10],['intensity',0,3],['style',0,15],['floors',1,10],['limit',5,130]]){
      if(r[field]==null)continue
      if(!Number.isFinite(r[field])||r[field]<min||r[field]>max||(['style','floors'].includes(field)&&!Number.isInteger(r[field])))throw Error('Проверьте '+field+' ('+min+'…'+max+')')
      obj[field]=r[field]
    }
    for(const key of ['name','signage','address','category','brand','code','type','temperature','source','date'])
      if(typeof r[key]==='string')obj[key]=r[key].slice(0,180)
    if(r.kind==='sign'){
      const original=editableSigns.find(s=>s.id===r.id)
      if(!Object.hasOwn(kinds,r.code)||(['6.9.1','Т.1','П.1'].includes(r.code)&&original?.code!==r.code))
        throw Error('Проверьте код знака')
      if(r.code==='3.24'&&!obj.limit)throw Error('Укажите ограничение скорости')
      if(original?.kind==='signal'||original?.kind==='pedestrian')delete obj.source
    }
    if(r.kind==='bump'&&(!(obj.height<=.25)||!obj.width||!obj.length))throw Error('Проверьте профиль неровности')
    if(r.kind==='store'&&!obj.name?.trim())throw Error('Введите название')
    if(r.kind==='store'&&r.parkingEntrance!=null){
      if(!Array.isArray(r.parkingEntrance)||r.parkingEntrance.length!==2||
        !r.parkingEntrance.every(v=>Number.isFinite(v)&&Math.abs(v)<8000)||
        Math.hypot(r.x-r.parkingEntrance[0],r.z-r.parkingEntrance[1])>180)throw Error('Въезд должен быть в пределах 180 м')
      obj.parkingEntrance=[...r.parkingEntrance]
    }
    if(r.kind==='lamp'&&!(obj.height>=3))throw Error('Высота фонаря от 3 м')
    if(r.detached)obj.detached=true
    if(r.deleted)obj.deleted=true
    return obj
  })
}
export function readChanges(){
  try{return validate(JSON.parse(localStorage.getItem(storageKey)||'[]'))}
  catch(e){console.warn('Локальные правки не прочитаны',e);return []}
}
export function applyChanges(rows=readChanges()){
  for(const row of [...validate(base),...validate(rows)])changes.set(row.id,row)
  for(const row of changes.values()){
    const {kind,...patch}=row
    if(kind==='lamp')continue
    const list=groups[kind],o=list.find(p=>p.id===row.id)
    if(kind==='building'){
      if(!o||o.name==='Вокзал Черепаново')continue
      const h=o.h,angle=row.heading||0,k=row.scale||1,c=Math.cos(angle)*k,s=Math.sin(angle)*k
      const move=([x,z])=>[row.x+c*(x-o.x)-s*(z-o.z),row.z+s*(x-o.x)+c*(z-o.z)]
      h[0]=h[0].map(move);h[1]=row.floors??h[1];h[3]=row.style??null
      for(const t of stores)if(t.buildingId===h[4]){
        ;[t.x,t.z]=move([t.x,t.z])
        if(t.entrance)t.entrance=move(t.entrance)
      }
      Object.assign(o,patch,{verificationStatus:'manual'})
      continue
    }
    if(row.deleted){if(o)list.splice(list.indexOf(o),1);continue}
    const target=o||{}
    if(kind==='store'&&o&&(Math.hypot(row.x-o.x,row.z-o.z)>.1||Math.abs(row.heading||0)>.001))
      patch.detached=true
    if(kind==='bump'){
      patch.heading??=0
      patch.snow=o?.snow??.18
      if(row.scale){patch.length*=row.scale;patch.width*=row.scale;patch.height*=row.scale}
    }
    if(kind==='sign')patch.heading??=0
    Object.assign(target,patch,{verificationStatus:'manual'})
    if(!o)list.push(target)
  }
}

