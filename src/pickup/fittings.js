import * as T from 'three'

const ring=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i*2*Math.PI/n))
const rubber=0x181719,chrome=0xd9d9d3,zinc=0x928d85
// Thin rolled edges, spot highlights on the lever and shadow inside the
// finger pocket all need to survive at a viewing distance of half a metre.
export function doorHardware(b,d){
  const {grid,deposit}=b
  const side=(x,y,z)=>[d*x*.001,y*.001,z*.001]
  const surround=(w,h,r,x)=>ring(12,a=>{
    const q=Math.round(a*6/Math.PI)%12
    const i=Math.floor(q/3)
    const t=(i+(q%3)/2)*Math.PI/2
    return side(x,765+Math.sign(Math.sin((i+.5)*Math.PI/2))*(h-r)+r*Math.sin(t),
      139+Math.sign(Math.cos((i+.5)*Math.PI/2))*(w-r)+r*Math.cos(t))
  })
  grid([[76,40,6,769],[76,40,6,781],[74,38,5,783],[68,33,5,784]].map(a=>surround(...a)),0x393635,'black')
  grid([[73,37,6,781],[72,36,5,788],[70,35,5,790],[64,29,4,790],[61,26,4,781],[1,1,.6,780]].map(a=>surround(...a)),rubber,'black')
  const lever=(section,c,f)=>grid([-61,-58,-50,0,50,58,61].map(z=>section.map(([x,y])=>{
    const u=z/61
    return side(x-7*u**8,y-1.7*u*u,139+z)
  })),c,f)
  lever([[783,792],[797,789],[799,786],[798,776],[796,772],[790,771],[786,775]],0xb5ada0,'metal')
  lever([[797,778],[796,775],[791,774]],0x434246,'black')
  lever([[783,745],[789,741],[790,738],[787,734]],0x484543,'black')
  // Cylinder, slotted dust shutter and recessed escutcheon.
  const lock=(profile,c,f)=>grid(profile.map(([x,r])=>ring(12,t=>side(x,764+r*Math.sin(t),235+r*Math.cos(t)))),c,f)
  lock([[767,13],[781,13],[782,11]],rubber,'black')
  lock([[781,11],[785,10.5],[786,8],[784,7.5],[785,.1]],chrome,'metal')
  grid([[-6,-1],[-6,1]].map(([a,z])=>[side(786,a+764,235+z),side(786,770,235+z)]),rubber,'black')
  // Amber repeater in a crimped metal collar, angled up on the shoulder.
  const repeater=(profile,c,f)=>grid(profile.map(([a,r])=>ring(16,t=>{
    const h=Math.sin(t)*r
    return side(739+a*.87-h*.49,900+h*.87+a*.49,-699+Math.cos(t)*r*1.29)
  })),c,f)
  repeater([[-15,20],[3,20],[4,19]],rubber,'black')
  repeater([[3,19],[7,18],[7,15]],chrome,'metal')
  repeater([[7,15],[13,14],[17,9],[18,.2]],0xe7801f,'lens')
  // Mirror boot, pivot collar and exposed tightening nut.
  for(const [r1,r2,h,x,y,n,c] of [[25,31,7,713,941,16,0x302d2c],[14,16,13,738,952,12,rubber],
    [15,15,6,746,957,6,zinc],[13,13,3,753,961,12,chrome]]){
    deposit(new T.CylinderGeometry(r1*.001,r2*.001,h*.001,n,1,true).scale(1,1,r1>20?1.55:1)
      .rotateZ(-d*1.04).translate(d*x*.001,y*.001,-.404),c,r1<=15?'metal':'black')
  }
  // Door glass scraper, join at quarter light, and bottom drain seam.
  grid([-.466,-.381,-.095,.21,.256].map(z=>[[.675,1.005],[.687,1.01],[.694,1.004],[.695,.999],[.69,.996]]
    .map(([x,y])=>[x*d,y,z])),0x242426,'black')
  grid([-.45,-.12,.255].map(z=>[[d*.696,.999,z],[d*.696,.997,z]]),zinc,'metal')
}

export function tailHardware(b,d){
  const {grid,deposit}=b
  const x=d*.342
  // Pressed hinge straps with paired flanges rolled around the exposed pin.
  for(const sign of [-1,1]){
    grid([-.026,-.021,0,.021,.026].map(u=>{
      const a=Math.abs(u)/.026
      return [[.005,.018],[.014,.022],[.042,.011],[.048,.006],[.051,-.004]]
        .map(([v,z])=>[x+u,.584+v*sign,2.175+z-.007*a**4])
    }),0xc9c6bc)
    for(const side of [-1,1]){
      deposit(new T.CylinderGeometry(.005,.006,.004,6,1,false).rotateX(Math.PI/2)
        .translate(x+.013*side,.584+sign*.035,2.192),zinc,'metal')
    }
  }
  // Tailgate catches, fasteners, U-shaped cargo tie-downs.
  for(const z of [.596,1.96]){
    const a=d*(z<1?.718:.749)
    b.tube([[a,.967,z-.032],[a,.99,z-.031],[a,.997,z],[a,.99,z+.031],[a,.967,z+.032]],.004,zinc,'metal',10)
  }
  const latch=(profile,c,mat)=>grid([-.02,-.016,.016,.02].map(dx=>profile.map(([y,z])=>[d*(.673+dx),y-.046,z-.004*(dx/.02)**6])),c,mat)
  latch([[.937,2.17],[.943,2.186],[.97,2.188],[.982,2.183],[.985,2.166]],0xcac9c3,'paint')
  latch([[.951,2.182],[.953,2.191],[.968,2.191],[.971,2.182]],zinc,'metal')
  for(const y of [.946,.976])deposit(new T.CircleGeometry(.0035,7).translate(d*.674,y-.046,2.189),rubber,'black')
}
