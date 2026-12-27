import * as T from 'three';
import {batch} from '../pickup.js';

const {PI,sin,cos,abs,sqrt,min,max}=Math;
const red=0xbd201c, burgundy=0x861610, rubber=0x16171c, dark=0x303035,
  chrome=0xe0e0de, steel=0x91989b, amber=0xee6e13;
const sides=[-1,1], axles=[-1.21,1.21];
const points=(count,fn)=>Array.from({length:count+1},(_,i)=>fn(i/count));
const arc=(center,side,r)=>points(28,t=>[side*.799,.317+.932*r*sin(t*PI),center-r*cos(t*PI)]);
// Painted belt-line to deck height at each cross section.
const profile=[[-1.865,.837],[-1.843,.848],[-1.775,.857],[-1.35,.891],[-.961,.933],
  [-.858,.946],[-.54,.94],[.36,.94],[1.12,.948],[1.37,.962],[1.82,.941],[2.058,.923],[2.109,.893]];
function deck(z){
  const i=profile.findIndex(a=>a[0]>=z);
  if(i<=0)return profile[i<0?profile.length-1:0][1];
  const [p,h]=profile[i-1], [q,j]=profile[i];
  return h+(j-h)*(z-p)/(q-p);
}
const shellWidth=z=>.800-.032*max(0,1-(z+1.865)/.114)**2-.045*max(0,1-(2.109-z)/.125)**2;

function lower(b){
  const {grid,box,tube}=b;
  box(0,.308,.151,1.151,.133,3.736,.044,rubber,'black');
  box(0,.365,.127,1.511,.076,1.50,.018,dark,'black');
  box(0,.576,-1.303,1.08,.441,.996,.07,rubber,'black');
  box(0,.547,1.479,1.12,.443,1.102,.055,rubber,'black');
  for(const z of axles)box(0,.301,z,1.406,.083,.094,.021,steel,'black');
  const cuts=[-1.865,-1.852,-1.815,-1.784,-1.70,-1.61,
    ...points(30,t=>-1.21-.354*cos(t*PI)),-.81,-.761,-.56,-.34,-.12,.061,.156,.31,.56,.77,.84,
    ...points(30,t=>1.21-.354*cos(t*PI)),1.64,1.82,1.972,2.01,2.058,2.088,2.109];
  for(const side of sides){
    grid(cuts.map(z=>{
      const h=deck(z), w=shellWidth(z);
      const dist=abs(abs(z)-1.21);
      const low=.318+.932*sqrt(max(0,.355**2-dist**2));
      const p=(offset,y)=>[side*(w-offset),y,z];
      const line=.719+.012*z;
      return [p(.086,low+.02),p(.034,low),p(.022,low+.012),
        p(.012,low+.24*(line-low)),p(.004,low+.71*(line-low)),
        p(.002,line-.02),p(0,line),p(.001,line+.011),
        p(.012,(h+line)*.5),p(.024,h-.043),p(.033,h-.019),
        p(.041,h-.007),p(.06,h),p(.103,h+.001),p(.168,h-.004)];
    }),red);
    for(const z of axles){
      const lip=arc(z,side,.355);
      grid(lip.map(([x,y,w])=>[[x,y,w],[side*.507,y,w]]),rubber,'black');
      grid(lip.map(([x,y,w],i)=>[[side*.767,y-.001,w],[x,y+.006,w],
        [side*.806,y+.018,w-.014*cos(i*PI/28)],[side*.791,y+.031,w-.023*cos(i*PI/28)]]),red);
      tube(lip,.008,chrome,'metal',28);
      tube(lip.map(([x,y,w])=>[x-side*.007,y-.006,w]),.009,rubber,'black',28);
      box(side*.682,.253,z+.367,.216,.325,.026,.009,0x1f2021,'black',.084);
    }
    // Period stainless waist trim with black insert follows the rising crease.
    const molding=[-1.77,-1.41,-.824,.167,.88,1.252,1.72,2.04].map(z=>[side*(shellWidth(z)+.004),.719+.012*z,z]);
    tube(molding,.012,chrome,'metal',20);
    tube(molding.map(([x,y,z])=>[x+side*.009,y,z]),.006,rubber,'black',20);
    box(side*.763,.326,-.002,.066,.085,1.662,.018,burgundy);
    box(side*.795,.351,-.002,.011,.017,1.658,.004,chrome,'metal');
    box(side*.796,.337,-.002,.009,.008,1.657,0,rubber,'black');
    // Door cut lines curve around the forward edge of the rear wheel opening.
    for(const path of [
      [[.744,.937,-.804],[.781,.868,-.831],[.802,.713,-.844],[.796,.572,-.82],[.784,.397,-.786],[.783,.369,-.765]],
      [[.744,.94,.121],[.784,.85,.14],[.803,.72,.151],[.795,.57,.156],[.782,.37,.158]],
      [[.746,.947,1.017],[.789,.82,1.063],[.804,.731,1.087],[.799,.684,1.071],[.796,.601,.95],[.791,.497,.858],[.783,.368,.81]]
    ])tube(path.map(([x,y,z])=>[side*x,y,z]),.0033,0x3c1113,'black',18);
    box(side*.783,.369,.021,.008,.007,1.595,0,0x421210,'black');
    for(const z of [.035,.924]){
      box(side*.786,.831,z,.017,.049,.146,.008,0x481212,'black');
      box(side*.797,.838,z,.021,.023,.152,.006,chrome,'metal');
      box(side*.795,.817,z,.014,.011,.121,0,rubber,'black');
    }
    box(side*.794,.787,.083,.012,.016,.016,.004,steel,'metal');
    box(side*.79,.791,-1.492,.019,.044,.081,.008,chrome,'metal');
    box(side*.802,.791,-1.492,.016,.035,.072,.007,amber,'lens');
    if(side>0){
      const cap=[[.793,1.639],[.862,1.639],[.884,1.668],[.884,1.786],[.862,1.81],[.79,1.81],
        [.772,1.783],[.772,1.665],[.793,1.639]];
      tube(cap.map(([y,z])=>[.812-(y-.73)*.19,y,z]),.003,0x611110,'black',28);
    }
  }
  for(const [start,end] of [[-1.865,-.856],[1.279,2.109]]){
    const zs=points(18,t=>start+(end-start)*t);
    grid(zs.map(z=>points(20,t=>{
      const u=t*2-1;
      return [.654*u,deck(z)+.016*(1-u*u)+.004*Math.exp(-u*u*55),z];
    })),red);
    for(const s of sides){
      tube(zs.map(z=>[s*.654,deck(z)+.001,z]),.003,0x421310,'black');
      tube(zs.map(z=>[s*.681,deck(z)+.003,z]),.004,red);
    }
  }
  for(const s of sides){
    const x=s*.322;
    box(x,.956,-.979,.486,.007,.107,.003,burgundy,'paint',-.09);
    for(let i=-12;i<=12;i++)box(x+i*.018,.959,-.979,.009,.005,.083,0,0x241314,'black',-.09);
  }
}

// Thin chrome surrounds and tinted panes share the same boundary curves.
function greenhouse(b,glass){
  const {box,grid,tube}=b;
  const roof=[[-.534,1.374,.652],[-.512,1.398,.661],[-.468,1.419,.668],
    [-.347,1.43,.677],[-.026,1.439,.682],[.39,1.441,.683],[.684,1.432,.678],
    [.807,1.413,.661],[.879,1.382,.651],[.896,1.363,.645]];
  grid(roof.map(([z,y,w])=>points(24,t=>{
    const u=t*2-1;
    return [u*w,y-.019*u*u-.023*u**16,z];
  })),red);
  function frame(outline){
    tube(outline,.014,rubber,'black',28);
    tube(outline.map(([x,y,z])=>[x*1.009,y+.005,z*1.005]),.005,chrome,'metal',28);
  }
  for(const s of sides){
    const front=s<0, bottom=front?-.882:1.32, top=front?-.515:.88;
    const pane=points(6,t=>points(18,u=>{
      const a=u*2-1;
      return [a*(.714-.069*t),.957+t*.419+.009*(1-a*a),bottom+t*(top-bottom)+s*.024*(1-a*a)];
    }));
    glass.grid(pane);
    frame(pane[0]);frame(pane.at(-1));
    grid(pane[0].map(([x,y,z])=>[[x,y,z],[x,y-.011,z+.038*s],[x,y-.033,z+.052*s]]),red);
    grid(pane.at(-1).map(([x,y,z])=>[[x,y,z],[x,y+.014,z-.037*s],[x,y+.016,z-.071*s]]),red);
    for(const d of [0,18])frame(pane.map(row=>row[d]));
  }
  for(const s of sides){
    const side=(x,y,z)=>[x*s,y,z];
    const A=[side(.714,.959,-.882),side(.752,.942,-.81),side(.681,1.347,-.44),side(.645,1.375,-.515)];
    grid([[A[0],A[1]],[A[3],A[2]]],red);
    tube([A[1],A[2]],.018,red);
    grid([
      [side(.752,.943,.934),side(.742,.945,1.172),side(.715,.956,1.334)],
      [side(.718,1.155,.843),side(.704,1.156,1.008),side(.685,1.163,1.122)],
      [side(.682,1.357,.741),side(.668,1.371,.824),side(.645,1.372,.882)]
    ],red);
    // The six rear pillar extractor slats are separate from the surrounding trim.
    for(let i=0;i<6;i++){
      const y=1.065+.018*i,t=(y-.945)/.42;
      box(s*(.743-.071*t),y,1.053-.018*i,.02,.011,.105,0,rubber,'black',0,.054*s);
    }
    const rail=roof.map(([z,y,w])=>side(w+.004,y-.04,z));
    tube(rail,.013,red,'paint',24);
    tube(rail.map(([x,y,z])=>[x+.008*s,y-.004,z]),.006,chrome,'metal',24);
    grid(roof.map(([z,y,w])=>[side(w,y-.04,z),side(w-.007,1.345,z),side(w-.032,1.339,z)]),red);
    // The opening is split at the B-pillar and quarter-light divider.
    const openings=[
      [[-.805,-.543],[-.433,-.405]],
      [[-.543,.113],[-.405,.108]],
      [[.174,.975],[.163,.739]]
    ];
    for(const [[a,z],[c,d]] of openings){
      const pane=points(5,v=>points(7,u=>{
        const bottom=a+(z-a)*u,upper=c+(d-c)*u;
        return side(.75-.07*v+.004*sin(PI*u),.954+.398*v,bottom+v*(upper-bottom));
      }));
      glass.grid(pane);
      for(const p of [pane[0],pane.at(-1),pane.map(r=>r[0]),pane.map(r=>r.at(-1))]){
        tube(p,.012,rubber,'black',9);
        tube(p.map(([x,y,z])=>[x+.009*s,y,z]),.005,chrome,'metal',9);
      }
    }
    box(s*.713,1.145,.142,.036,.434,.06,.009,red,'paint',0,0,s*.17);
    box(s*.736,.941,.092,.067,.033,1.852,.014,red);
    // Hinged side mirror, chromed rear housing and smoked inset.
    box(s*.776,.975,-.714,.039,.047,.082,.012,rubber,'black');
    tube([side(.776,.975,-.714),side(.84,1.021,-.718),side(.855,1.059,-.719)],.013,chrome,'metal');
    box(s*.878,1.094,-.718,.151,.097,.047,.021,steel,'metal',0,-.21*s);
    box(s*.884,1.094,-.695,.138,.086,.013,.006,0x596a78,'lens',0,-.21*s);
  }
  // Parked wipers follow the windscreen rake.
  for(const x of [-.22,.412]){
    tube([[x,.962,-.948],[x-.036,1.0,-.903],[x-.247,1.016,-.884]],.006,steel,'metal');
    box(x-.241,1.017,-.887,.409,.013,.014,.004,rubber,'black',0,0,.04);
  }
}

function interior(b){
  const {box,tube,deposit}=b;
  box(0,.755,-.776,1.485,.32,.296,.038,0x211e1d,'black');
  box(0,.871,-.602,1.416,.107,.102,.021,0x41291d,'black');
  box(-.355,.907,-.595,.454,.106,.124,.034,rubber,'black');
  const ring=new T.TorusGeometry(.178,.013,8,36).rotateX(-.384).translate(-.353,.825,-.443);
  deposit(ring,rubber,'black');
  box(-.353,.819,-.442,.351,.042,.037,.017,dark,'black');
  box(-.353,.819,-.442,.097,.074,.069,.018,rubber,'black');
  tube([[-.353,.825,-.443],[-.353,.711,-.686]],.031,dark,'black');
  box(0,.569,.85,1.376,.259,.435,.044,0x422e29,'black');
  box(0,.757,1.048,1.402,.391,.178,.042,0x402c26,'black',.143);
  box(0,.902,1.191,1.398,.077,.286,.011,dark,'black');
  for(const side of sides){
    const x=side*.353;
    box(x,.474,-.166,.564,.184,.487,.065,0x4c3832,'black');
    box(x,.729,.069,.558,.571,.148,.069,0x422f2a,'black',.128);
    box(x,1.099,.126,.295,.159,.137,.052,0x382923,'black',.09);
    for(const d of sides)box(x+d*.08,1.017,.117,.015,.122,.015,0,steel,'metal');
    for(let i=-4;i<=4;i++)box(x+i*.041,.799,-.003,.007,.332,.014,0,0x271c19,'black',.128);
    box(side*.734,.663,.013,.053,.549,1.763,.023,0x302725,'black');
    box(side*.71,.895,.013,.041,.058,1.763,.01,rubber,'black');
  }
  box(0,1.291,-.526,.228,.061,.031,.012,rubber,'black');
  tube([[0,1.291,-.526],[0,1.361,-.493]],.009,steel,'metal');
}

function fascia(b,headlights,taillights){
  const {box,grid,tube,deposit}=b;
  box(0,.57,-1.81,1.529,.522,.122,.058,red);
  box(0,.693,-1.861,1.527,.235,.046,.022,rubber,'black');
  box(0,.7,-1.888,.733,.223,.042,.018,chrome,'metal');
  box(0,.7,-1.911,.71,.203,.014,.006,0x101214,'black');
  for(let j=-5;j<=5;j++)box(0,.7+.018*j,-1.921,.7,.005,.009,0,steel,'metal');
  for(let i=-4;i<=4;i++)box(.076*i,.7,-1.919,.006,.198,.005,0,dark,'black');
  box(0,.703,-1.93,.052,.071,.014,.006,chrome,'metal');
  box(0,.703,-1.938,.044,.061,.006,.002,0x811912);
  tube([[-.014,.687,-1.944],[.008,.701,-1.944],[-.004,.724,-1.944],[-.004,.689,-1.944],[.016,.692,-1.944]],.003,chrome,'metal',15);
  // Pairs of independent round low and high beam optics in rectangular black masks.
  for(const side of sides){
    box(side*.551,.694,-1.882,.38,.207,.026,.012,0x26272a,'black');
    for(const x of [side*.46,side*.641]){
      const disk=(r,z,color,finish)=>deposit(new T.CylinderGeometry(r,r,.016,36)
        .rotateX(PI/2).translate(x,.696,z),color,finish);
      disk(.089,-1.896,rubber,'black');
      disk(.083,-1.904,chrome,'metal');
      disk(.077,-1.911,dark,'black');
      deposit(new T.TorusGeometry(.079,.0045,7,40).translate(x,.696,-1.918),chrome,'metal');
      grid([[.00007,-1.936],[.033,-1.933],[.066,-1.925],[.075,-1.918]]
        .map(([r,z])=>points(36,t=>[x+r*cos(t*2*PI),.696+r*sin(t*2*PI),z])),0xfff7e5,'lamp');
      headlights.push([x,.696,-1.941]);
    }
    box(side*.63,.549,-1.876,.196,.071,.029,.012,chrome,'metal');
    box(side*.676,.548,-1.896,.09,.056,.015,.005,amber,'lens');
    box(side*.584,.548,-1.896,.089,.056,.015,.005,0xeceadf,'lens');
    for(let i=-3;i<=3;i++)box(side*.676+.011*i,.548,-1.905,.003,.049,.004,0,0xb1490e,'lens');
  }
  box(0,.587,2.054,1.527,.606,.119,.048,red);
  box(0,.874,2.102,1.413,.008,.036,.003,burgundy);
  box(0,.894,2.093,1.409,.012,.029,.004,chrome,'metal');
  box(0,.699,2.12,.618,.186,.019,.007,burgundy);
  box(0,.823,2.125,.028,.022,.014,.006,chrome,'metal');
  for(const side of sides){
    box(side*.525,.692,2.115,.412,.19,.034,.015,chrome,'metal');
    box(side*.525,.692,2.135,.398,.175,.012,.005,rubber,'black');
    box(side*.659,.692,2.147,.115,.151,.018,.007,amber,'lens');
    box(side*.516,.692,2.147,.158,.151,.018,.007,0xde1210,'lens');
    box(side*.38,.731,2.147,.09,.072,.018,.006,0xb90c0d,'lens');
    box(side*.38,.648,2.147,.09,.063,.018,.006,0xece1d0,'lens');
    for(let j=-6;j<=6;j++)
      box(side*.517,.691+.01*j,2.157,.152,.003,.003,0,0xaa0505,'lens');
    taillights.push([side*.516,.692,2.161]);
  }
  for(const [z,y,sign] of [[-1.933,.453,-1],[2.171,.478,1]]){
    box(0,y,z,1.551,.088,.079,.031,chrome,'metal');
    box(0,y,z+sign*.038,1.525,.031,.018,.007,rubber,'black');
    for(const s of sides){
      box(s*.414,y,z+sign*.031,.051,.165,.081,.019,rubber,'black');
      box(s*.764,y,z-sign*.037,.091,.087,.163,.034,rubber,'black');
      box(s*.796,y,z-sign*.114,.031,.076,.132,.014,rubber,'black');
      box(s*.33,y-.052,z-sign*.065,.059,.073,.113,.009,steel,'metal');
    }
  }
  deposit(new T.CylinderGeometry(.026,.028,.269,16,1,true).rotateX(PI/2).translate(-.521,.229,2.053),steel,'metal');
  deposit(new T.CircleGeometry(.025,16).translate(-.521,.229,2.181),rubber,'black');
}

export function buildVaz(root){
  const b=batch(), glass=batch(),headlights=[],taillights=[];
  lower(b);
  greenhouse(b,glass);
  interior(b);
  fascia(b,headlights,taillights);
  const shells=new T.Group();
  b.build(shells);
  const lights=shells.children.find(m=>m.name==='lamp');
  // Retarget the shared pickup reflector texture to four 150 mm optics.
  const {uv,position}=lights.geometry.attributes;
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),center=Math.sign(x)*(abs(x)<.55?.46:.641);
    uv.setXY(i,.5+(x-center)/.15,.5+(position.getY(i)-.696)/.15);
  }
  uv.needsUpdate=true;
  lights.material.emissiveIntensity=1.35;
  const glazing=new T.MeshStandardMaterial({color:0x29353c,metalness:.3,roughness:.16,
    side:T.DoubleSide,opacity:.44,transparent:true,depthWrite:false,envMapIntensity:1.2});
  glazing.forceSinglePass=true;
  glass.build(shells,glazing);
  root.add(shells);
  return {front:axles[0],rear:axles[1],track:1.36,radius:.30,headlights,taillights,
    plateFront:[.323,-1.959],plateRear:[.693,2.14]};
}
