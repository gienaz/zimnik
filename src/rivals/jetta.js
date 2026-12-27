import * as T from 'three'
import {batch} from '../pickup.js'

const {sin,cos,PI,abs,min,max,sqrt}=Math
const samples=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
const paint=0xc7ccd1, lip=0xb2b9c0, seal=0x18191c, rubber=0x252629, shadow=0x090b0e
const chrome=0xd9dfe5, steel=0x959ca4, weave=0x454447, black='black', metal='metal', lens='lens'
const axle=1.2375
// Longitudinal section. Each station carries shoulder height, half beam and taper.
const stations=[
  [-1.942,.751,.730],[-1.922,.774,.772],[-1.883,.786,.798],
  [-1.79,.797,.818],[-1.55,.817,.825],[-1.18,.851,.830],[-.86,.878,.831],
  [-.735,.884,.832],[.11,.897,.832],[.96,.912,.832],[1.42,.926,.83],
  [1.62,.928,.828],[2.06,.909,.817],[2.133,.902,.81],[2.18,.892,.78],[2.201,.875,.732]
]
function section(z){
  const i=stations.findIndex(row=>row[0]>=z)
  if(i===0||i<0)return stations[i===0?0:stations.length-1].slice(1)
  const [a,h,w]=stations[i-1],[b,H,W]=stations[i],t=(z-a)/(b-a)
  return [h+t*(H-h),w+t*(W-w)]
}
const sill=z=>section(z)[0]+.005
const sideX=(z,y)=>section(z)[1]-max(0,y-section(z)[0]+.115)*.39

function shell(b){
  const {box,tube,grid}=b
  box(0,.29,.128,1.20,.118,3.98,.04,rubber,black)
  box(0,.443,.08,1.49,.20,1.63,.028,seal,black)
  box(0,.572,-1.37,1.185,.45,1.03,.028,seal,black)
  box(0,.613,1.57,1.24,.54,1.19,.038,seal,black)
  const arches=[-axle,axle].flatMap(z=>samples(30,t=>z-.355*cos(t*PI)))
  const rows=[...stations.map(a=>a[0]),...arches,-1.625,-.848,.851,1.624].sort((a,b)=>a-b)
  for(const s of [-1,1]){
    grid(rows.map(z=>{
      const [h,w]=section(z)
      const d=min(abs(z+axle),abs(z-axle))
      const low=.289+sqrt(max(0,.355**2-d*d))
      const ridge=h-.117, line=(t)=>low+t*(ridge-low)
      const p=(dx,y)=>[s*(w-dx),y,z]
      return [p(.067,low+.015),p(.034,low),p(.027,low+.013),p(.011,line(.48)),
        p(.003,line(.79)),p(0,ridge-.004),p(0,ridge+.005),p(.008,ridge+.020),
        p(.028,h-.037),p(.042,h-.009),p(.049,h),p(.069,h+.005),p(.090,h+.005)]
    }),paint)
    grid(rows.filter(z=>z>=-.86&&z<=1.62).map(z=>{
      const [h,w]=section(z)
      return [[s*(w-.073),h,z],[s*(w-.122),h+.005,z],[s*(w-.123),h-.29,z]]
    }),rubber,black)
    for(const z of [-axle,axle]){
      const arc=(t,r,dx)=>{
        const a=PI*t, u=z-r*cos(a)
        return [s*(section(u)[1]+dx),.288+r*sin(a),u]
      }
      grid(samples(32,t=>[arc(t,.354,-.227),arc(t,.354,-.019),arc(t,.351,.009),
        arc(t,.356,.016),arc(t,.378,.015),arc(t,.389,.003),arc(t,.392,-.027)]),rubber,black)
      grid(samples(32,t=>{
        const [x,y,u]=arc(t,.354,-.227)
        return [[x,y,u],[x,.281,u]]
      }),shadow,black)
      tube(samples(32,t=>arc(t,.381,.014)),.0028,0x48484c,black)
      box(s*.716,.244,z+.365,.187,.145,.016,.004,rubber,black,.088)
    }
    box(s*.801,.266,0,.065,.104,1.821,.018,rubber,black)
    box(s*.815,.301,0,.033,.009,1.794,.003,0x555558,black)
    // Pinch welds and door gaps terminate at the rear wheel cut-out.
    const cut=(z,y,d=0)=>[s*(sideX(z,y)+d),y,z]
    for(const coords of [
      [[-.781,.887],[-.789,.844],[-.804,.766],[-.782,.52],[-.754,.329]],
      [[.141,.897],[.141,.85],[.139,.775],[.133,.509],[.126,.32]],
      [[1.047,.92],[1.05,.875],[1.046,.79],[1.002,.731],[.966,.68],[.94,.587]]
    ])tube(coords.map(([z,y])=>cut(z,y,y<.50?-.019:.003)),.0033,0x292c30,black,16)
    for(const [a,d] of [[-1.887,-1.554],[-.934,-.799],[-.783,.126],[.143,.91],[1.56,2.15]]){
      const strip=(y,dx)=>samples(6,t=>{
        const z=a+(d-a)*t
        return [s*(section(z)[1]+dx),y+.013*z,z]
      })
      grid([[.486,-.017],[.49,.002],[.503,.008],[.547,.008],[.554,.003],[.559,-.013]]
        .map(([y,x])=>strip(y,x)),rubber,black)
      tube(strip(.537,.008),.0033,steel,metal)
    }
    for(const z of [.032,.92]){
      const y=section(z)[0]-.104
      box(s*.827,y,z,.022,.06,.168,.009,seal,black)
      box(s*.841,y+.008,z,.023,.026,.150,.006,0x353638,black)
      box(s*.855,y+.012,z,.003,.005,.126,0,steel,metal)
      b.deposit(new T.CylinderGeometry(.01,.01,.009,14).rotateZ(PI/2)
        .translate(s*.844,y+.004,z+.06),chrome,metal)
    }
    box(s*.83,.69,-.936,.012,.043,.079,.005,seal,black)
    box(s*.839,.69,-.936,.01,.036,.071,.004,0xe6761a,lens)
    if(s===1){
      tube(samples(32,t=>[.83,.664+.071*cos(t*2*PI),1.738+.071*sin(t*2*PI)]),.0025,rubber,black,32)
    }
  }
  for(const front of [true,false]){
    const panel=rows.filter(z=>front?z<=-.735:z>=1.42)
    const point=(z,a)=>{
      const [h,w]=section(z)
      return [(w-.068)*a,h+.005+.026*(1-a*a)+.003*(1-a**12),z]
    }
    grid(panel.map(z=>samples(24,t=>point(z,2*t-1))),paint)
    for(const s of [-1,1]){
      const edge=front?.82:.93
      tube(panel.map(z=>point(z,s*edge)),.003,0x44494d,black,panel.length)
      if(front)tube(panel.map(z=>point(z,s*.729)),.0035,lip,'paint',panel.length)
    }
  }
  box(0,.897,-.81,1.304,.029,.088,.012,seal,black)
  for(let i=-13;i<=13;i++)box(i*.034,.912,-.81,.011,.006,.064,0,0x43484c,black)
}

function salon(b,glass){
  const {grid,tube,box}=b
  // Transverse roof sections are narrower than the belt line, with a pressed gutter.
  const roof=[[-.344,1.358,.645],[-.318,1.39,.65],[-.25,1.408,.66],
    [-.105,1.423,.666],[.32,1.427,.666],[.675,1.42,.666],[.832,1.405,.661],
    [.914,1.387,.658],[.959,1.352,.65]]
  grid(roof.map(([z,h,w])=>samples(20,u=>{
    const a=u*2-1
    return [w*a,h-.024*a*a-.024*a**12,z]
  })),paint)
  for(const front of [true,false]){
    const bottom=front?-.865:1.563,top=front?-.323:.935
    function screen(v,a){
      const z=bottom+(top-bottom)*v+(front?1:-1)*(.061-.05*v)*a*a
      return [(.734-.091*v)*a,(front?.899:.948)*(1-v)+1.36*v-.019*a*a,z]
    }
    glass.grid(samples(8,v=>samples(18,u=>screen(v,2*u-1))))
    for(const v of [0,1]){
      tube(samples(20,t=>screen(v,t*2-1)),.016,seal,black,20)
      grid(samples(20,t=>{
        const a=t*2-1,p=screen(v,a)
        if(v){
          const [z,h,w]=front?roof[0]:roof.at(-1)
          return [p,[w*a,h-.024*a*a-.024*a**12,z],
            [w*a,h-.024*a*a-.024*a**12-.01,z+(front?.012:-.012)]]
        }
        return [p,[p[0],p[1]-.025,p[2]+(front?1:-1)*.085]]
      }),paint)
    }
    for(const s of [-1,1]){
      tube(samples(10,v=>screen(v,s)),.014,seal,black,12)
      grid(samples(10,v=>{
        const [x,y,z]=screen(v,s)
        const edgeZ=front?-.748+.497*v:1.218-.489*v
        const edgeY=sill(edgeZ)*(1-v)+1.311*v
        const edgeX=s*(.775-.117*v)
        return [[x-s*.037,y-.016,z],[x,y,z],[x+s*.019,y+.003,z],
          [(x+edgeX)/2+s*.016,(y+edgeY)/2+.012,(z+edgeZ)/2],
          [edgeX,edgeY,edgeZ],[edgeX-s*.044,edgeY,edgeZ]]
      }),paint)
    }
    if(!front)for(let i=1;i<12;i++)tube(samples(10,t=>screen(i/12,t*2-1)),.0011,0x584234,black,10)
    else for(const a of [-.39,.52]){
      const [x,y,z]=screen(.065,a)
      tube([[x+.16,y-.02,z-.036],[x-.017,y+.001,z-.021],[x-.18,y-.002,z-.009]],.005,seal,black)
      tube(samples(7,t=>{const p=screen(.08,a-.36+.72*t);p[2]-=.018;return p}),.006,rubber,black,8)
    }
  }
  for(const s of [-1,1]){
    function edge(v,z){
      return [s*(.775-.117*v+.009*sin(PI*v)),sill(z)*(1-v)+1.311*v,z]
    }
    grid(roof.map(([z,h,w])=>[[s*w,h-.048,z],[s*(w+.006),1.331,z],
      [s*w,1.307,z],[s*(w-.055),1.31,z]]),paint)
    tube(roof.map(([z,h,w])=>[s*(w+.006),h-.045,z]),.007,seal,black,20)
    tube(roof.map(([z,h,w])=>[s*(w+.011),h-.04,z]),.003,steel,metal,20)
    for(const [l0,l1,r0,r1] of [[-.748,-.251,.095,.095],[.184,.184,.895,.712],[.92,.733,1.218,.735]]){
      const sideGlass=(v,u)=>edge(v,(l0+(r0-l0)*u)*(1-v)+(l1+(r1-l1)*u)*v)
      glass.grid(samples(8,v=>samples(8,u=>sideGlass(v,u))))
      for(const a of [0,1]){
        tube(samples(9,v=>sideGlass(v,a)),.011,seal,black,10)
        tube(samples(9,u=>sideGlass(a,u)),.012,rubber,black,10)
      }
    }
    grid(samples(8,v=>[edge(v,.09),edge(v,.186)]),rubber,black)
    tube(samples(10,v=>edge(v,.139)),.0035,shadow,black,10)
    grid([[edge(0,-.745),edge(0,-.512)],[edge(.35,-.57),edge(.35,-.51)]],seal,black)
    box(s*.847,.965,-.598,.159,.044,.081,.015,rubber,black,0,-s*.09)
    box(s*.925,1.011,-.605,.189,.132,.082,.029,rubber,black,0,-s*.177)
    box(s*.923,1.012,-.571,.162,.105,.016,.007,steel,metal,0,-s*.177)
    // Cloth seats with side supports, separate head restraints and steel posts.
    box(s*.354,.494,-.148,.49,.139,.546,.06,weave,black)
    box(s*.354,.764,.123,.471,.582,.131,.059,weave,black,.177)
    for(const j of [-1,1]){
      box(s*.354+j*.19,.762,.093,.09,.53,.14,.043,0x333336,black,.177)
      box(s*.354+j*.068,1.075,.181,.013,.122,.012,.005,steel,metal)
      box(s*.354+j*.068,1.007,1.136,.013,.16,.012,.004,steel,metal)
    }
    box(s*.354,1.161,.186,.247,.142,.096,.044,weave,black,.12)
    box(s*.354,1.107,1.141,.241,.138,.093,.04,weave,black,.19)
  }
  box(0,.72,1.057,1.363,.545,.183,.059,weave,black,.214)
  box(0,.714,-.645,1.459,.289,.299,.041,rubber,black)
  box(-.35,.87,-.642,.432,.111,.28,.044,seal,black)
  box(0,1.266,-.332,.222,.069,.029,.012,seal,black)
  tube([[0,1.27,-.333],[0,1.344,-.341]],.009,rubber,black)
  b.deposit(new T.TorusGeometry(.173,.015,8,34).rotateX(-.393).translate(-.355,.867,-.37),rubber,black)
  box(-.355,.867,-.37,.34,.067,.056,.021,rubber,black,-.393)
}

function badge(b,y,z,r,sign){
  const ring=new T.TorusGeometry(r,.081*r,7,40).translate(0,y,z)
  b.deposit(ring,chrome,metal)
  b.deposit(new T.CylinderGeometry(r,r,.01,36).rotateX(PI/2).translate(0,y,z-sign*.006),seal,black)
  const line=(a,d)=>b.tube([a,d].map(([u,v])=>[u*r,y+v*r,z+sign*.002]),.077*r,chrome,metal,1)
  line([-.42,.87],[0,.02]);line([0,.02],[.42,.87])
  line([-.9,.33],[-.43,-.83]);line([-.43,-.83],[0,-.125])
  line([0,-.125],[.43,-.83]);line([.43,-.83],[.9,.33])
}

function bumpers(b){
  for(const d of [-1,1]){
    const z=d===-1?-2.033:2.327
    const curve=[[-.822,-.358],[-.825,-.219],[-.82,-.129],[-.805,-.075],
      [-.777,-.039],[-.738,-.022],[-.643,-.013],[-.36,-.005],[0,0],[.36,-.005],
      [.643,-.013],[.738,-.022],[.777,-.039],[.805,-.075],[.82,-.129],[.825,-.219],[.822,-.358]]
    const sweep=profile=>curve.map(([x,a],i)=>{
      const start=curve[max(0,i-1)],end=curve[min(curve.length-1,i+1)]
      const angle=Math.atan2(end[1]-start[1],end[0]-start[0])
      return profile.map(([u,h])=>[x-u*sin(angle),h,z+d*(a+u*cos(angle))])
    })
    b.grid(sweep([[-.1,.523],[-.031,.526],[-.009,.516],[.002,.501],[.004,.454],
      [-.003,.445],[-.001,.438],[-.004,.423],[-.023,.408],[-.068,.403]]),rubber,black)
    b.grid(sweep([[-.046,.416],[-.016,.41],[-.016,.387],[-.027,.334],[-.043,.294],[-.065,.277],[-.108,.268]]),lip)
    b.grid(sweep([[-.109,.274],[-.053,.269],[-.044,.252],[-.056,.223],[-.105,.221]]),seal,black)
    b.grid(sweep([[.003,.486],[.004,.49],[.004,.493]]),steel,metal)
  }
}

function front(b){
  const {box,grid,tube}=b
  box(0,.603,-1.89,1.552,.311,.126,.045,paint)
  box(0,.65,-1.936,1.542,.212,.053,.02,seal,black)
  grid([[-1.92,.806],[-1.949,.785],[-1.961,.77],[-1.962,.747]].map(([z,h])=>
    samples(20,t=>[.759*(2*t-1),h-.025*(2*t-1)**2,z+.04*(2*t-1)**6])),paint)
  box(0,.648,-1.963,.899,.195,.024,.008,shadow,black)
  for(let i=-2;i<=2;i++){
    box(0,.648+.036*i,-1.981,.886,.011,.029,.002,0x393b3c,black,.15)
    box(0,.652+.036*i,-1.996,.881,.002,.002,0,0x575a59,black)
  }
  for(let i=-5;i<=5;i++)box(i*.079,.65,-1.974,.007,.18,.009,0,rubber,black)
  badge(b,.65,-2.001,.075,-1)
  for(const s of [-1,1]){
    const x=.605*s
    box(x,.648,-1.962,.312,.181,.043,.016,seal,black,0,-s*.064)
    box(x,.649,-1.978,.285,.157,.03,.013,chrome,metal,0,-s*.064)
    grid(samples(10,v=>samples(20,u=>{
      const du=u*2-1,dv=v*2-1
      return [x+s*du*.138,.65+dv*.072,-2.003+.008*du+.008*du*du+.004*dv*dv]
    })),0xfcfaf2,'lamp')
    for(let i=-6;i<=6;i++){
      const a=i/7
      tube(samples(5,t=>[x+s*.138*a,.579+.142*t,-2.004+.008*a+.008*a*a+.004*(2*t-1)**2]),.0011,0xa1a5aa,lens)
    }
    box(x,.384,-2.008,.213,.059,.019,.006,seal,black)
    box(x,.384,-2.017,.201,.047,.011,.004,0xe98418,lens)
    for(let i=-4;i<=4;i++)box(x+i*.022,.384,-2.024,.003,.044,.003,0,0xffac37,lens)
  }
  box(0,.344,-2.003,.818,.107,.017,.008,shadow,black)
  for(let i=-2;i<=2;i++)box(0,.344+.019*i,-2.015,.817,.005,.011,0,0x383a3c,black)
  box(0,.454,-2.043,.548,.128,.022,.009,seal,black)
}

function rear(b){
  const {box,grid,tube}=b
  box(0,.612,2.137,1.566,.534,.134,.032,paint)
  grid([[2.152,.934],[2.194,.915],[2.21,.887],[2.211,.859],[2.207,.814]].map(([z,h])=>
    samples(20,t=>[.766*(2*t-1),h-.026*(2*t-1)**2,z-.036*(2*t-1)**6])),paint)
  box(0,.682,2.203,.742,.264,.016,.007,lip)
  box(0,.669,2.218,.559,.137,.021,.007,rubber,black)
  box(0,.77,2.223,.567,.042,.049,.011,seal,black)
  box(0,.75,2.246,.527,.005,.004,.001,steel,metal)
  badge(b,.852,2.225,.043,1)
  for(const s of [-1,1]){
    tube([[s*.391,.519,2.21],[s*.392,.67,2.21],[s*.389,.776,2.209],[s*.413,.802,2.209],
      [s*.708,.806,2.192],[s*.713,.87,2.186]],.0035,seal,black,24)
    const x=s*.585
    box(x,.666,2.207,.393,.231,.045,.017,seal,black,0,s*.052)
    box(x,.664,2.224,.371,.211,.032,.011,0x610f10,lens,0,s*.052)
    for(let i=0;i<3;i++){
      const u=x+s*(i-1)*.122,z=2.244-(i-1)*.006
      box(u,.709,z,.118,.097,.014,.004,[0xc6c3b8,0x9e2117,0xe97312][i],lens)
      box(u,.612,z,.118,.086,.014,.004,i===1?0xe42620:0xa30e0b,lens)
      for(let j=-3;j<=3;j++)box(u+j*.015,.663,z+.008,.002,.19,.002,0,0x9c392c,lens)
    }
    box(x,.664,2.256,.371,.007,.006,0,0x39070a,lens,0,s*.052)
    box(s*.804,.664,2.132,.024,.19,.125,.009,0x941413,lens,0,s*.23)
    box(s*.805,.713,2.131,.026,.081,.126,.009,0xb14f0e,lens,0,s*.23)
  }
  // Relief lettering on the right edge of the boot lid.
  const letters=[
    [[0,.22],[.12,0],[.7,0],[.84,.17],[.84,1]],
    [[.82,0],[0,0],[0,1],[.82,1],[0,1],[0,.53],[.68,.53]],
    [[0,1],[.89,1],[.445,1],[.445,0]],[[0,1],[.89,1],[.445,1],[.445,0]],
    [[0,0],[.42,1],[.88,0],[.69,.4],[.18,.4]]
  ]
  box(.574,.851,2.207,.195,.049,.013,.004,rubber,black)
  letters.forEach((letter,i)=>{
    const pts=letter.map(([x,y])=>[.49+.035*i+.032*x,.835+.032*y,2.218])
    for(let k=1;k<pts.length;k++)tube([pts[k-1],pts[k]],.0029,chrome,metal,1)
  })
  b.deposit(new T.CylinderGeometry(.031,.032,.236,16,1,true).rotateX(PI/2).translate(-.479,.20,2.187),steel,metal)
  b.deposit(new T.CircleGeometry(.03,16).translate(-.479,.20,2.302),shadow,black)
}

export function buildJetta(root){
  const body=batch(),glass=batch()
  shell(body);salon(body,glass);bumpers(body);front(body);rear(body)
  body.build(root)
  const panes=new T.MeshStandardMaterial({color:0x30474b,roughness:.11,metalness:.35,
    transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide,envMapIntensity:1.36})
  panes.forceSinglePass=true
  glass.build(root,panes)
  return {front:-axle,rear:axle,track:1.41,radius:.30,
    headlights:[[-.605,.65,-2.014],[.605,.65,-2.014]],
    taillights:[[-.585,.611,2.262],[.585,.611,2.262]],
    plateFront:[.454,-2.056],plateRear:[.669,2.231]}
}
