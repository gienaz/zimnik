import * as T from 'three'
import {fascia} from './commercial/fronts.js'
import {elevation} from './network.js'

// East-facing elevations. NGS 28 Aug 2021, frames 64 and 68 in the reference index.
// Use the actual outline for the axes so the details follow an edited building.
export function civic(h,base,mesh,group,lamps){
  const palace=h[4]===78209456
  if(!palace&&h[4]!==107045833)return false
  const g=h[0],a=g[palace?8:0],b=g[palace?5:1]
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI
  const x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,c=Math.cos(angle),s=Math.sin(angle)
  const p=(r,y,d)=>new T.Vector3(x+c*r-s*d,base+y,z+s*r+c*d)
  const box=(r,y,d,w,t,l,col,tilt=0)=>mesh.box(p(r,y,d),w,t,l,angle,col,tilt)
  const stone=0xb3a693,white=0xeee6d7,snow=0xdde6f0,basecoat=0x756c66
  const plaster=palace?0xc4b9a5:0xe7b47a,red=0xa54730
  const span=palace?55.8:42.9,H=h[1]*3.22
  box(0,H/2-.4,.19,span,H+.93,.43,plaster)
  box(0,.16,.45,span,1.26,.19,basecoat)
  for(const y of [.8,H-.18,H+.09]){
    box(0,y,.56,span+.19,.18,.28,y>H?snow:white)
  }
  function window(r,y,w,t,k){
    box(r,y,.46,w+.26,t+.26,.18,palace?stone:white)
    const warm=[1.36,.71,.28]
    box(r,y,.57,w,t,.085,k%9===0?warm:0x172436)
    for(const d of [-.49,0,.49])box(r+d*w,y,.64,.065,t,.08,white)
    box(r,y+t*.22,.63,w,.074,.09,white)
    box(r,y-t/2-.11,.69,w+.38,.11,.37,snow)
  }
  for(let i=0;i<h[1];i++){
    for(const side of [-1,1]){
      for(let j=0;j<(palace?5:4);j++){
        const r=(palace?13:6.9)+j*(palace?3.16:3.76)
        if(!palace&&!i&&side===-1&&j>0)continue
        window(side*r,1.93+i*3.19,palace?1.64:1.48,palace?1.97:1.76,i*4+j+side)
      }
    }
    if(i)for(let j=-2;j<=2;j++)window(j*(palace?3.82:1.71),1.8+i*3.15,palace?2.12:1.13,2.09,i+j)
  }
  if(palace){
    for(const k of [-9.6,-5.76,-1.92,1.92,5.76,9.6]){
      const r=k*.991
      for(const [y,w,t] of [[.44,1.08,.88],[.99,.88,.17],[H-1.09,.89,.23],[H-.84,1.08,.26]])
        box(r,y,2.03,w,t,w,white)
      mesh.rod(p(r,1.06,2.03),p(r,H-1.13,2.03),.75,white,true)
      box(r,H-.6,1.34,1.1,.24,2.15,white)
    }
    for(const k of [-1,1])for(const j of [3.67,7.52])window(k*j,1.85,1.88,1.9,j)
    for(let i=0;i<4;i++)box(0,H-.59+.21*i,1.62,21.3+i*.28,.19,2.73+i*.18,i===3?snow:white)
    const peak=p(0,H+2.61,2.97)
    mesh.tri(p(-11.7,H,2.97),p(11.7,H,2.97),peak,stone)
    for(const k of [-1,1]){
      mesh.rod(p(k*11.8,H+.02,2.97),peak,.39,white)
      mesh.rod(p(k*11.8,H+.25,2.97),p(0,H+2.84,2.97),.14,snow)
      for(let i=1;i<=9;i++)box(k*i,H+.36+(9-i)*.095,3.01,.23,(10-i)*.19,.12,white)
    }
    box(0,3.89,1.18,4.14,1.24,1.7,white)
    fascia(group,{name:'ДВОРЕЦ КУЛЬТУРЫ',id:'dk'},p(0,3.9,2.05),angle,2.98,.57)
  }else{
    for(const side of [-1,1]){
      box(side*4.82,3.27,.66,.52,6.87,.56,red)
      for(let i=0;i<15;i++)box(side*4.82,.47+i*.44,.94,.66,.112,.17,plaster)
      mesh.rod(p(side*5.66,H+.1,.96),p(0,H+2.16,.96),.31,red)
      mesh.rod(p(side*5.66,H+.3,.96),p(0,H+2.36,.96),.109,snow)
      box(side*10.74,H+.23,-8,21.62,.25,18.57,red)
      box(side*10.74,H+.4,-8,21.66,.14,18.63,snow)
      for(let i=0;i<12;i++){
        const a=side*(1.45+.17*i),b=side*(1.45+.17*(i+1))
        mesh.rod(p(a,2.35+.46*Math.cos((1.45+.17*i)/3.5*1.57),2.58),p(b,2.35+.46*Math.cos((1.45+.17*(i+1))/3.5*1.57),2.58),.22,red)
      }
    }
    mesh.tri(p(-5.48,H,.9),p(0,H+2.14,.9),p(5.48,H,.9),plaster)
    box(0,3.54,1.43,5.5,.22,2.5,red);box(0,3.7,1.43,5.54,.14,2.55,snow)
    box(0,3.33,2.56,5.39,.95,.21,red)
    fascia(group,{name:'ГОСТИНИЦА',brand:'hotel',id:'hotel'},p(0,3.34,2.69),angle,5.22,.82)
  }
  for(const k of [-1,1]){
    box(k*.7,1.78,.83,1.39,2.95,.64,white)
    box(k*.7,1.74,1.19,1.2,2.66,.16,0x583d31)
    box(k*.7,2.06,1.29,1,1.51,.06,[1.31,.72,.28])
    box(k*.22,1.69,1.34,.065,.42,.12,white)
    const light=p(k*(palace?6:2.3),3.5,3)
    light.tint=palace?[.64,.58,.43]:[.83,.42,.18];light.shop=true;lamps.push(light)
    box(k*(palace?6:2.3),3.09,palace?2.06:1.76,.42,.14,.38,[2.8,1.75,.9])
  }
  for(let i=0;i<4;i++)box(0,.38-i*.15,1.68+i*.69,palace?20.6:5.12,.32,1.04,basecoat)
  if(palace)for(const side of [-1,1]){
    for(const r of [10,17]){
      const point=p(side*r,0,9),y=elevation(point.x,point.z)+.5
      const at=(a,b,d)=>{const v=p(side*r+a,0,9+d);v.y=y+b;return v}
      for(let i=0;i<4;i++)mesh.rod(at(-1.2,i<2?0:.27+i*.13,i<2?i*.15:-.12),at(1.2,i<2?0:.27+i*.13,i<2?i*.15:-.12),.13,0x744736)
      for(const k of [-.86,.86])mesh.rod(at(k,-.59,0),at(k,.73,-.12),.095,0x333134)
    }
  }
  return true
}
