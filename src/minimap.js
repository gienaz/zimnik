const $=id=>document.getElementById(id)
export const metres=n=>n>=1000?(n/1000).toLocaleString('ru-RU',{maximumFractionDigits:1})+' км':Math.round(n)+' м'
export function drawRoute(c,route,scale,info){
  const points=route.points,first=info?.pos||points[0],end=points.at(-1)
  c.beginPath();c.moveTo(first.x,first.z)
  for(const p of points)if(!info||p.d>info.progress)c.lineTo(p.x,p.z)
  c.lineJoin=c.lineCap='round'
  c.lineWidth=8/scale;c.strokeStyle='#07354a';c.stroke()
  c.lineWidth=4.5/scale;c.strokeStyle='#62dbff';c.stroke()
  c.beginPath();c.arc(end.x,end.z,6/scale,0,2*Math.PI)
  c.fillStyle='#ff8a47';c.fill();c.lineWidth=2/scale;c.strokeStyle='#fff';c.stroke()
}
export function createMiniMap(all,tiles,rail){
  const radar=$('radar'),c=radar.getContext('2d')
  // Index small road batches once. No city-wide label layout during driving.
  const chunks=new Map()
  for(const s of all){
    const count=Math.ceil(s.length/130)
    for(let i=0;i<count;i++){
      const x=s.x+s.dx*i/count,z=s.z+s.dz*i/count
      const key=Math.floor(x/200)+','+Math.floor(z/200)
      if(!chunks.has(key))chunks.set(key,{x:Math.floor(x/200)*200+100,z:Math.floor(z/200)*200+100,paths:new Map()})
      const {paths}=chunks.get(key)
      if(!paths.has(s.width))paths.set(s.width,new Path2D())
      const path=paths.get(s.width)
      path.moveTo(x,z);path.lineTo(x+s.dx/count,z+s.dz/count)
    }
  }
  return (car,route,info)=>{
    const width=radar.clientWidth,height=radar.clientHeight
    if(!width||!height)return
    const ratio=Math.min(2,devicePixelRatio||1)
    const w=Math.round(width*ratio),h=Math.round(height*ratio)
    if(radar.width!==w||radar.height!==h){radar.width=w;radar.height=h}
    const k=width/(290+Math.min(140,Math.abs(car.speed)*5))
    c.setTransform(ratio,0,0,ratio,0,0)
    c.fillStyle='#101c24';c.fillRect(0,0,width,height)
    c.save();c.translate(width/2,height*.63)
    c.save();c.rotate(-car.heading);c.scale(k,k);c.translate(-car.x,-car.z)
    c.fillStyle='#263844'
    for(const t of tiles.values())if(Math.abs(t.x-car.x)<610&&Math.abs(t.z-car.z)<610)c.fill(t.p)
    c.lineCap=c.lineJoin='round'
    for(const t of chunks.values()){
      if(Math.abs(t.x-car.x)>540||Math.abs(t.z-car.z)>540)continue
      for(const [size,path] of t.paths){
        c.strokeStyle=size>=10?'#c09e74':size>=7?'#91a4ae':'#566e7d'
        c.lineWidth=Math.max(1.5/k,size);c.stroke(path)
      }
    }
    c.strokeStyle='#92a0a8';c.lineWidth=2/k;c.stroke(rail)
    c.setLineDash([4/k,4/k]);c.strokeStyle='#111d25';c.stroke(rail);c.setLineDash([])
    if(route)drawRoute(c,route,k,info)
    c.restore()
    c.beginPath();c.moveTo(0,-10);c.lineTo(7,8);c.lineTo(0,5);c.lineTo(-7,8);c.closePath()
    c.lineWidth=4;c.strokeStyle='#0d2938';c.stroke()
    c.fillStyle='#69dfff';c.fill();c.lineWidth=1.4;c.strokeStyle='#fff';c.stroke()
    c.restore()
    c.save();c.translate(width-13,13);c.rotate(-car.heading)
    c.fillStyle='#0a141ee0';c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.fill()
    c.font='bold 10px Arial';c.fillStyle='white';c.textAlign='center';c.fillText('С',0,4)
    c.fillStyle='#ffb875';c.fillRect(-2,-10,4,3);c.restore()
    $('cue').hidden=!info
    if(info){
      $('cueArrow').textContent=info.icon
      $('cueText').textContent=info.next?metres(info.next):info.action
      $('cueTotal').textContent=info.action==='До цели'?info.action:'Ещё '+metres(info.left)
    }
  }
}
