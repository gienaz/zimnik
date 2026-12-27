// Inspect the actual game patches as editable quads, before draw-call batching.
// Run from the project root after tools/retopo.py.
import {mkdir,writeFile} from 'node:fs/promises'
import {Float32BufferAttribute,BufferGeometry} from 'three'
import {weighted,buildPanels} from '../src/pickup/topology.js'
import panels from '../src/pickup/panels.json' with {type:'json'}

const lines=[
  '# IZH pickup - retopologized sheet metal and glazing, dimensions in metres',
  '# Adapted from Abandoned Soviet Car - IZH-2715 by Mikhail Volkov (@mgv)',
  '# https://sketchfab.com/3d-models/abandoned-soviet-car-izh-2715-b97884f0730d42a68c1a6a9a9874159d',
  '# CC BY 4.0 https://creativecommons.org/licenses/by/4.0/'
]
let base=1,quads=0
for(const glass of [false,true]){
  const ids=panels.filter(p=>(p[2]==='glass')===glass)
    .flatMap(([name,type])=>type==='pair'?[name+'.R',name+'.L']:[name])
  buildPanels({grid(rows){
    const g=new BufferGeometry(),cols=rows[0].length
    g.setAttribute('position',new Float32BufferAttribute(rows.flat(2),3))
    weighted(g,cols)
    lines.push('o '+ids.shift().replaceAll(' ','_'))
    for(const [key,tag] of [['position','v'],['normal','vn']]){
      const a=g.attributes[key].array
      for(let i=0;i<a.length;i+=3)lines.push(tag+' '+[a[i],a[i+1],a[i+2]].map(n=>n.toFixed(6)).join(' '))
    }
    for(let i=1;i<rows.length;i++)for(let j=1;j<cols;j++){
      const k=base+i*cols+j
      lines.push('f '+[k-cols-1,k-cols,k,k-1].map(n=>n+'//'+n).join(' '))
      quads++
    }
    base+=rows.length*cols
  }},glass)
}
await mkdir('proof',{recursive:true})
await writeFile('proof/izh-panels.obj',lines.join('\n')+'\n')
console.log(base-1,'vertices',quads,'quads')

