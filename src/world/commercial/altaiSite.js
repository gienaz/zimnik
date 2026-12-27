// Building from OSM. The parking layout is game geometry, kept separate
// from surveyed parking polygons. X east, Z south in metres.
export const altaiId=1060928857
const angle=Math.atan2(-5.8,42),c=Math.cos(angle),s=Math.sin(angle)
// Metres along the shopfront from its western end, and out towards Sovetskaya.
export const onFront=(u,d)=>[580.3+u*c+s*d,477.4+u*s-c*d]
export const driveway=onFront(2.5,5.2),signAt=onFront(-1,3.65)
export const altaiLot={
  id:'altai-126',name:'Парковка у Пятёрочки',address:'Алтайская, 126',
  parkingEntrance:driveway,
  points:[[-2,.65],[42.5,.65],[42.5,10.6],[-2,7.3],[-2,.65]].map(p=>onFront(...p)),
  bays:[6.5,10.7,14.9,24.7,28.9,33.1,37.3].map((u,i)=>{
    const [x,z]=onFront(u,2.88+.049*u)
    return {x,z,yaw:angle+Math.PI/2+.78,car:({1:1,4:3,6:0})[i]}
  })
}
export const meetingBay=altaiLot.bays[3]

