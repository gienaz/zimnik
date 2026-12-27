// Observations only. No panorama imagery is bundled. Distances are estimates
// along the OSM centre lines, not positions of the panorama camera.
export const arms=[
  {key:'N',suffix:171,at:21.4,bearing:2.978865,view:'north',priority:'2.4',stop:true},
  {key:'S',suffix:350,at:10.6,bearing:6.111067,view:'south',priority:'2.4'},
  {key:'E',suffix:270,at:13.6,bearing:4.719333,view:'east',priority:'2.1',stop:true,arrow:'8.3.1'},
  {key:'W',suffix:83,at:16.5,bearing:1.451071,view:'west',priority:'2.1',stop:true,arrow:'8.3.2'}
]
export function placeJunction(data){
  const id=1105800308
  for(const {key,suffix,at,bearing:a,view,priority,stop,arrow} of arms){
    const c=Math.cos(a),s=Math.sin(a)
    const x=73.6-at*s,z=507.4+at*c
    function pos(right,along){
      return {x:+(x+right*c+along*s).toFixed(3),z:+(z+right*s-along*c).toFixed(3)}
    }
    const evidence={reference:'yandex/panorama/'+view,date:'2025',coordinateStatus:'estimated',verificationStatus:'referenced'}
    const light=data.find(o=>o.id==='signal-'+id+'-'+suffix)
    Object.assign(light,pos(5.52,-1.65),evidence,{crosswalk:{x,z,bearing:a,arm:key},crown:priority})
    // Two opposing plates on each post, with priority signs on the signals.
    const approach=[...(arrow?['3.4',arrow]:[]),'5.19.1',...(stop?['6.16']:[])]
    const exit=['5.19.1',...(key==='E'?['3.24','3.27']:[])]
    function stack(inbound,codes,back){
      const heading=inbound?a:(a+Math.PI)%(2*Math.PI)
      const plates=codes.slice(1).map(code=>code==='3.24'?{code,limit:40}:{code})
      const height=inbound?(stop?1.92:2.34):key==='E'?1.35:2.34
      data.push({id:'romanova-'+key+(inbound?'-in':'-out'),source:'romanova-'+key,
        ...pos(inbound?6.32:-5.53,inbound?-1.65:1.65),heading,...evidence,
        reference:inbound?evidence.reference:'yandex/panorama/centre-'+key,
        height,code:codes[0],kind:arrow&&inbound?'truck':'crossing',plates,
        reverse:{code:'5.19.2',height:back.length?1.54:2.34,plates:back},
        yellowFrame:codes[0]==='5.19.1',support:'pole'})
    }
    stack(true,approach,[])
    stack(false,exit,key==='E'?[{code:'3.27'}]:[])
    if(key==='N'){
      for(const [suffix,side] of [[81,-1],[261,1]]){
        const head=data.find(o=>o.id==='pedestrian-'+id+'-'+suffix)
        Object.assign(head,pos(5.23*side,0),{reference:'yandex/panorama/north',coordinateStatus:'estimated'})
      }
    }
  }
}
