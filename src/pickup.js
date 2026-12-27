import * as T from 'three';
import {doorHardware,tailHardware} from './pickup/fittings.js';
import {pickupFinish} from './pickup/patina.js';
import {rearLampPressings,rearLamps} from './pickup/optics.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {weatheredPaint,flutedReflector,sidewall} from './pickup/finish.js';

// The outward face of the rear apron is also the datum for the clear lenses.
function cargo(b){
  const {box,grid,deposit}=b;
  box(0,.606,1.28,1.01,.081,1.764,0,edge);
  for(const d of [-1,1]){
    box(d*.619,.606,.604,.24,.081,.412,0,edge);
    box(d*.619,.606,1.876,.24,.081,.572,0,edge);
  }
  // Roll-formed cargo deck and rounded side returns.
  for(let i=-5;i<=5;i++){
    grid([.482,.521,2.018,2.051].map((z,j)=>
      [[-.037,0],[-.022,.013],[.022,.013],[.037,0]]
        .map(([x,h])=>[.096*i+x,.6467+h*[0,1,1,0][j],z])),0xcfd0cf);
  }
  // Wrap the apron into the same rear corner as the upright. Each
  // station runs from the sill return up to the underside of the gate.
  const turn=[[0,2.176,0],[.666,2.176,0],[.745,2.172,.12],
    [.762,2.169,.4],[.778,2.152,.68],[.790,2.127,.91],[.796,2.107,1]]
  for(const d of [-1,1]){
    grid(turn.map(([x,z,k])=>{
      const out=1-k
      const p=(y,rise,setback)=>[d*(x-k*rise),y,z+setback*out-k*rise*.30]
      return [p(.349,.035,-.048),p(.349,.035,-.006),p(.355,.034,0),
        p(.399,.023,0),p(.521,.006,0),p(.539,0,0),p(.553,0,-.001),
        p(.563,0,-.008),p(.564,0,-.058)]
    }))
  }
  box(0,.767,2.139,1.315,.404,.065,.013,white);
  box(0,.761,2.109,1.384,.405,.013,.006,gasket,'black');
  box(0,.760,2.096,1.262,.341,.027,.006,edge);
  for(const d of [-1,1]){
    const folded=[[.602,2.09],[.631,2.11],[.632,2.163],[.636,2.17],[.644,2.172],
      [.712,2.172],[.729,2.169],[.745,2.152],[.757,2.127],[.763,2.107]].map(([x,z])=>[x+.033,z]);
    grid(folded.map(([x,z])=>[[d*x,.539,z],[d*x,.96,z],[d*x,.968,z-.002],[d*x,.972,z-.014],
        [d*x,.972,z-.056]]));
    // Hinges sit below the door opening, overlapping the apron slightly.
    const x=d*.342;
    for(const [dx,len] of [[-.045,.033],[0,.053],[.045,.033]]){
      deposit(new T.CylinderGeometry(.012,.012,len,12,1,true).rotateZ(PI/2).translate(x+dx,.584,2.187),0xb6b3a5,'metal');
    }
    deposit(new T.CylinderGeometry(.006,.006,.13,10).rotateZ(PI/2)
      .translate(x,.584,2.187),0x787671,'metal');
    for(const s of [-1,1])deposit(new T.CircleGeometry(.0118,12).rotateY(s*PI/2)
      .translate(x+s*.0616,.584,2.187),0x675e50,'metal');
    for(const y of [.706,.771])deposit(new T.CircleGeometry(.005,8).translate(d*.685,y,2.173),seam,'metal');
  }
  grid(stations(2,t=>[[-.053,0],[-.007,.002],[0,.007],[.001,.013],[0,.017],[-.006,.02],[-.068,.02]]
    .map(([v,u])=>[(t*2-1)*.656,.956+u,2.169+v])));
  // Recessed towing access plate and a thin turned-under painted flange.
  box(0,.456,2.179,.131,.084,.01,.004,0xadaea9);
  box(0,.457,2.184,.105,.073,.01,.005,edge);
  for(const dx of [-.038,.038])deposit(new T.CircleGeometry(.005,8).translate(dx,.457,2.19),trim,'metal');
  grid([-.754,-.74,-.718,-.681,0,.681,.718,.74,.754].map(x=>{
    const end=T.MathUtils.smoothstep(abs(x),.681,.754)
    return [[.003,.03],[.013,.022],[.015,.011],[.01,.002],[-.012,0]]
      .map(([v,h])=>[x,.349+h,2.176+v*(1-end)-end*.014])
  }),edge)
  const outlet=new T.CylinderGeometry(.029,.029,.419,20,1,true).rotateX(PI/2).translate(.386,.244,2.024);
  deposit(outlet,0x767776,'metal');
  deposit(new T.TorusGeometry(.028,.002,5,18).translate(.386,.244,2.233),0x90918c,'metal');
  deposit(new T.CircleGeometry(.0285,18).translate(.386,.244,2.223),gasket,'black');
  // Number light on the single central, double-curved cover.
  grid(stations(18,t=>{
    const a=t*2-1,x=.165*a,sweep=Math.sqrt(Math.max(.001,1-a**8));
    return [[.882,.079],[.888,.088],[.916,.076],[.932,.057],[.938,.037],[.938,-.003]]
      .map(([y,d])=>[x,.859+(y-.882)*sweep,2.169+d*sweep]);
  }));
  box(0,.860,2.209,.283,.012,.062,.005,seam,'black');
  box(0,.854,2.214,.23,.005,.042,.001,0xe7d7ab,'lens');
}

const {sin,cos,abs,sqrt,PI}=Math, tau=2*PI;
const V=T.Vector3;
const white=0xe2e3e2, edge=0xbfc2bf, seam=0x343538, gasket=0x171719, trim=0x303134;
const aluminium=0xbfc1c5, silver=0xdde1e3, tire=0x242427, amber=0xde6712;
const stations=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));

// One planar bevel per edge, three face normals per corner. A rectangular
// stamping needs 44 triangles regardless of length, with flat central faces.
function pressedBox(w,h,l,r){
  const sizes=[w*.5,h*.5,l*.5],p=[],normal=[],indices=[];
  const point=(corner,axis)=>3*corner+axis;
  const face=(a,b,c)=>{
    const u=new V().fromArray(p,3*a),v=new V().fromArray(p,3*b).sub(u),t=new V().fromArray(p,3*c).sub(u);
    if(v.cross(t).dot(u)>0)indices.push(a,b,c);
    else indices.push(a,c,b);
  };
  const quad=(a,b,c,d)=>{face(a,b,c);face(c,d,a)};
  r=Math.min(...sizes.map(v=>v*.82),r);
  for(let i=0;i<8;i++){
    for(let axis=0;axis<3;axis++)for(let j=0;j<3;j++){
      const sign=(i&(1<<j))?1:-1;
      p.push(sign*(sizes[j]-(axis===j?0:r)));
      normal.push(axis===j?sign:0);
    }
    indices.push(...([0,3,5,6].includes(i)?[0,2,1]:[0,1,2]).map(axis=>point(i,axis)));
  }
  for(let axis=0;axis<3;axis++){
    const a=(axis+1)%3,b=(axis+2)%3,s=1<<axis;
    for(const i of [0,s])quad(point(i,axis),point(i+(1<<a),axis),point(i+(1<<a)+(1<<b),axis),point(i+(1<<b),axis));
    for(let i=0;i<8;i++)if(!(i&s))quad(point(i,a),point(i,b),point(i+s,b),point(i+s,a));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
  g.setIndex(indices);
  return g;
}

// Bake each finish to one indexed mesh. The axle and body share this helper;
// the three wheel meshes are then reused on all four corners.
export function batch(isWheel=false){
  const layers=new Map();
  let pickup=false;
  function deposit(g,rgb,finish='paint'){
    if(!layers.has(finish))layers.set(finish,{p:[],n:[],c:[],idx:[]});
    const {p,n,c,idx}=layers.get(finish), base=p.length/3;
    const col=new T.Color(rgb);
    if(!g.attributes.normal)g.computeVertexNormals();
    const {position,normal}=g.attributes;
    for(let i=0;i<position.count;i++){
      p.push(position.getX(i),position.getY(i),position.getZ(i));
      n.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      c.push(col.r,col.g,col.b);
    }
    if(g.index)for(const i of g.index.array)idx.push(base+i);
    else for(let i=0;i<position.count;i++)idx.push(base+i);
    g.dispose();
  }
  function box(x,y,z,w,h,l,r,rgb,finish,rx=0,ry=0,rz=0){
    const g=pickup
      ? (r>=.007?pressedBox(w,h,l,r):new T.BoxGeometry(w,h,l))
      : (r?new RoundedBoxGeometry(w,h,l,1,r):new T.BoxGeometry(w,h,l));
    g.rotateZ(rz).rotateY(ry).rotateX(rx).translate(x,y,z);
    deposit(g,rgb,finish);
  }
  function tube(points,r,rgb,finish,steps=6){
    const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
    const count=pickup?Math.max(2,Math.round(.55*steps),Math.round((points.length-1)*.7)):Math.max(points.length-1,steps);
    deposit(new T.TubeGeometry(path,count,r,pickup?(r<.006?3:4):6,false),rgb,finish);
  }
  function grid(rows,rgb=white,finish='paint'){
    const p=[],idx=[];
    const m=rows[0].length;
    for(let i=0;i<rows.length;i++)for(let j=0;j<m;j++){
      const k=i*m+j;
      p.push(...rows[i][j]);
      if(i&&j)idx.push(k-m-1,k-m,k,k,k-1,k-m-1);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(idx);
    if(pickup||isWheel)weighted(g,m);
    deposit(g,rgb,finish);
  }
  function build(parent,override=null,truck=false){
    for(const [name,{p,n,c,idx}] of layers){
      const geometry=new T.BufferGeometry();
      for(const [key,array] of [['position',p],['normal',n],['color',c]])
        geometry.setAttribute(key,new T.Float32BufferAttribute(array,3));
      geometry.setIndex(idx);
      if(override){
        const part=new T.Mesh(geometry,override);
        part.name=override.transparent?'glazing':name;
        parent.add(part);
        continue;
      }
      const [metalness,roughness]={
        paint:[.1,.29],metal:[.92,.18],black:[.02,.69],lens:[.35,.17],lamp:[.18,.16]
      }[name];
      let map=null;
      if(isWheel && name==='black')map=sidewall();
      if(!isWheel && !truck && name==='paint')map=weatheredPaint();
      if(name==='lamp')map=flutedReflector(truck);
      if(map){
        const uv=[];
        for(let i=0;i<p.length;i+=3){
          const x=p[i],y=p[i+1],z=p[i+2];
          if(isWheel)uv.push(.5-z/.62,.5+y/.62);
          else if(name==='lamp'){
            const cx=truck?.519:.537,cy=truck?.665:.711,d=truck?.176:.196;
            uv.push(.5+(x-Math.sign(x)*cx)/d,.5+(y-cy)/d);
          }
          else uv.push(.5+(z+.12*(.792-abs(x)))/4.8,(y+(.79-abs(x))*.11)/1.6);
        }
        geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      }
      const material=new T.MeshStandardMaterial({vertexColors:true,metalness,roughness,map,side:T.DoubleSide});
      if(isWheel&&name==='black'){
        material.bumpMap=map;
        material.bumpScale=.001;
      }
      if(name==='paint' && !isWheel){
        material.bumpMap=map;
        material.bumpScale=.00066;
      }
      if(name==='lamp'){
        material.emissiveMap=map;
        material.emissive.setHex(0xffefc9);
        material.emissiveIntensity=.39;
        material.bumpMap=map;
        material.bumpScale=.0014;
        if(truck){
          material.transparent=true;
          material.forceSinglePass=true;
          material.depthWrite=false;
          material.opacity=.59;
          material.roughness=.125;
          material.metalness=.12;
          material.bumpScale=.00071;
          material.envMapIntensity=1.14;
        }
      }
      const mesh=new T.Mesh(geometry,material);
      mesh.castShadow=mesh.receiveShadow=true;
      mesh.name=name;
      parent.add(mesh);
    }
  }
  return {deposit,box,tube,grid,build,usePickupProfiles(){pickup=true}};
}

import {buildPanels,weighted} from './pickup/topology.js';

function body(b){
  b.usePickupProfiles();
  const {box,tube,grid}=b;
  // Chassis, rocker panels, transmission tunnel and dark inner wheel tubs
  box(0,.339,.14,1.016,.083,3.14,.029,gasket,'black');
  box(0,.595,-1.298,.968,.402,.903,.048,gasket,'black');
  // Axle pumpkin and leaf packs are visible below the shallow rear apron.
  b.deposit(new T.SphereGeometry(.123,12,6).scale(1.24,.96,1.36).translate(0,.295,1.2),gasket,'black');
  b.deposit(new T.CylinderGeometry(.039,.039,1.137,10).rotateX(PI/2).translate(0,.294,.545),trim,'metal');
  for(const d of [-1,1]){
    grid(stations(14,t=>{
      const h=.244+.087*(2*t-1)**2,z=.579+1.27*t,x=d*.468;
      return [[x-.034,h+.014,z],[x-.034,h,z],[x+.034,h,z],[x+.034,h+.014,z]];
    }),gasket,'black');
  }
  box(0,.362,-.135,1.34,.048,1.426,.012,trim,'black');
  for(const z of [-1.2,1.2])box(0,.301,z,1.27,.118,.132,.022,trim,'black');
  buildPanels(b);
  box(0,1.023,-.84,.577,.018,.066,.008,gasket,'black');
  for(let i=-13;i<=13;i++)box(i*.02,1.033,-.84,.006,.004,.057,0,trim,'black');
  for(const side of [-1,1]){
    for(const z of [-1.2,1.2]){
      const length=z>0?.297:.176;
      grid(stations(3,t=>stations(4,u=>[
        side*(.514+.218*u-.012*t**4),.376-length*t+.007*(2*u-1)**6,
        z+.398+.046*t*t+.012*sin(PI*u)
      ])),0x282829,'black');
      box(side*.62,.35,z+.408,.207,.018,.014,.004,trim,'metal');
    }
    doorHardware(b,side);
    tailHardware(b,side);
    box(side*.738,.800,1.283,.028,.314,1.726,.008,edge);
    // Deep-drawn inner wheel housing with flange and transverse press ribs.
    grid([-.411,-.388,-.373,-.346,-.288,-.221,-.205,-.188,-.17,-.06,.06,.17,.188,.205,.221,.288,.346,.373,.388,.411].map(z=>{
      const t=1-T.MathUtils.smoothstep(abs(z),.29,.411);
      const rib=.008*(1-T.MathUtils.smoothstep(abs(abs(z)-.196),.004,.023));
      return [[.477,0],[.492,.007],[.503,.075],[.512,.104],[.531,.121],
        [.552,.127],[.681,.127],[.708,.12],[.735,.1]].map(([x,h])=>
          [side*(x-.5*rib),.645+t*(h+rib),1.2+z]);
    }),edge);
    for(let i=0;i<4;i++)box(side*.725,.953,.652+i*.433,.027,.028,.053,.004,trim,'metal');
    for(const z of [.535,.848,1.728,2.013])box(side*.715,.795,z,.025,.30,.039,.004,0xa5a5a0);
    box(side*.339,.27,.064,.095,.059,2.85,.015,gasket,'black');
  }
  cargo(b);
}

function cab(b){
  const {box,tube,grid}=b;
  for(const side of [-1,1]){

    // Stem, rubber boot and the tapered, mildly swept mirror housing.
    const foot=new T.CylinderGeometry(.025,.029,.026,16).scale(1,1,1.54)
      .rotateZ(-side*1.13).translate(side*.721,.944,-.404);
    b.deposit(foot,gasket,'black');
    tube([[side*.738,.947,-.404],[side*.771,.971,-.399],
      [side*.783,1.042,-.396],[side*.819,1.055,-.401]],.011,trim,'black',12);
    const contour=(r,sweep)=>stations(16,t=>{
      const u=cos(t*tau),v=sin(t*tau),a=.087*r*Math.sign(u)*abs(u)**.41;
      return [side*(.84+a),1.056+(.046+.04*a)*r*Math.sign(v)*abs(v)**.4,
        -.401+sweep-.29*a];
    });
    grid([[.012,-.044],[.85,-.036],[.97,-.026],[1,.009],[.93,.019],[.89,.014]]
      .map(v=>contour(...v)),0x242325,'black');
    grid([contour(.001,.016),contour(.91,.016)],0x9da7a8,'metal');
    const fastener=new T.CylinderGeometry(.012,.012,.009,10).rotateX(PI/2).translate(side*.59,1.402,.46);
    b.deposit(fastener,0x989995,'metal');
  }
  box(0,.775,.418,1.465,.406,.056,.016,edge);
  for(const dx of [-.08,.557]){
    b.deposit(new T.CylinderGeometry(.014,.02,.021,12).translate(dx,1.029,-.766),trim,'black');
  }
}

// Ribbed glass, metal headlight bowls and narrow black bezels.
function face(b){
  const {box,grid,deposit}=b;
  // IZH 2715. X and Y in mm, third coordinate = forward reach (-Z).
  // Sections of the scan normalised to 2400 mm wheelbase, reflected about
  // the centreline. Restore the undamaged light surrounds on both sides.
  const p=(x,y,r)=>[x*.001,y*.001,-r*.001];
  const mirror=half=>[...half.slice(1).reverse().map(([x,...rest])=>[-x,...rest]),...half];
  // Apron turns back behind the bar, closing against the inner wing lips.
  grid([
    [573,1746,1742,707,1718],[547,1768,1763,707,1728],[521,1790,1776,709,1733],
    [476,1775,1766,703,1718],[416,1746,1731,693,1702],[390,1724,1708,685,1697],
    [368,1691,1676,628,1651],[359,1657,1646,579,1622],[356,1616,1604,521,1598]
  ].map(([h,c,r,w,d])=>mirror([p(0,h,c),p(w*.46,h,c-3),p(w*.8,h,r),
    p(w*.93,h,r+.36*(d-r)),p(w*.983,h,d+7),p(w,h,d),p(w-(h<391?48:5),h+4,d-28)])),white);

  // Each slice includes the upper reveal and return under the bonnet.
  // Cheeks sweep around the headlight and taper inwards below the indicators.
  const mould=[
    [0,829,1816,540,1796],[190,828,1816,540,1796],[395,826,1813,541,1792],
    [416,825,1812,542,1790],[524,824,1810,542,1785],[618,821,1805,543,1782],
    [676,818,1800,546,1778],[706,814,1797,549,1773],[719,808,1792,554,1765],
    [728,799,1786,562,1754],[733,790,1782,568,1747],[717,781,1750,566,1719]
  ];
  const cheek=([x,h,z,l,d])=>{
    const inset=Math.sign(x)*Math.max(0,(abs(x)-654)*.27);
    // Give the reflector bowls clearance behind the lens and expose the
    // full height of the shutters, including the outermost two columns.
    const recess=abs(x)<410?23:abs(x)<625?50:abs(x)<710?8:0;
    return [p(x-inset,l+8,d-37),p(x-inset,l,d-6),p(x-inset,l+4,d+1),
      p(x-inset*.86,l+23,d+3-recess*.16),p(x-inset*.5,660,(z+d)*.5-3-recess),
      p(x-inset*.18,749,z-7-recess),p(x,h-13,z-5-recess*.27),p(x,h-5,z-9),p(x*.982,h+5,z-37)];
  };
  grid(mirror(mould).map(cheek),0x161719,'black');
  // Close the few millimetres between the dark mask and the folded hood hem.
  grid(mirror(mould.slice(0,-1)).map(([x,h,z])=>[p(x,h-7,z-7),p(x,h+1,z-1),p(x*.983,h+6,z-18)]),gasket,'black');

  // Short end returns close the gap between the projecting grille crown
  // and the wing as seen looking along the car from the other side.
  for(const side of [-1,1])grid([772,800,814,821].map(y=>
    [p(side*393,y,1806),p(side*394,y,1782),p(side*394,y,1771)]),0x121214,'black');

  // Open-backed folded louvres project ahead of the black radiator core.
  // Primary and secondary rows meet at a slightly proud centre beam.
  const faceZ=(x,y)=>1818-10*(x/410)**2-9*((y-682)/132)**2+4*(y-675)/130;
  for(const [y0,y1] of [[555,651],[688,798]]){
    for(let i=-16;i<=16;i++){
      const x=i*23.3;
      grid([y0,(y0+y1)*.5,y1].map(y=>{
        const z=faceZ(x,y);
        return [p(x-4.3,y,z-24),p(x-3.8,y,z),p(x+3.8,y,z),p(x+4.3,y,z-24)];
      }),0x202228,'black');
      // Polished injection mould parting line on the leading edge.
      grid([y0,(y0+y1)*.5,y1].map(y=>{
        const z=faceZ(x,y)+.38;
        return [p(x-3.74,y,z),p(x-2.02,y,z+.28)];
      }),0x464746,'black');
    }
  }
  for(const [h,r] of [[548,8],[670,19],[806,9]]){
    grid(stations(8,t=>{
      const x=800*t-400,z=faceZ(x,h);
      return [p(x,h-r,z-16),p(x,h-r,z),p(x,h-r+3,z+3),p(x,h+r-2,z+3),
        p(x,h+r,z),p(x,h+r,z-15)];
    }),0x1b1c20,'black');
  }
  box(0,.67,-1.822,.105,.035,.009,.004,0x121314,'black');

  for(const side of [-1,1]){
    grid([544,567,662,742,807].map(y=>{
      const z=faceZ(400,y);
      return [p(side*384,y,z-16),p(side*389,y,z+2),p(side*399,y,z+2),p(side*405,y,z-22)];
    }),0x1b1c1d,'black');
    for(const h of [583,763]){
      const x=side*.412;
      deposit(new T.CircleGeometry(.005,8).rotateY(PI).translate(x,h*.001,-1.803),0x898880,'metal');
      box(x,h*.001,-1.805,.007,.0013,.002,0,gasket,'black',0,0,.5*side);
    }

    // 176 mm convex fluted glass. The scan bows 17 mm from rim to axis.
    const centerX=519*side,centerY=665;
    const turn=(profile,color,finish,n=32)=>grid(profile.map(([r,z])=>stations(n,t=>{
      const u=cos(t*tau);
      return p(centerX+r*u,centerY+r*sin(t*tau),z-side*r*u*.035);
    })),color,finish);
    turn([[109,1734],[109,1786],[106,1795],[101,1800],[96,1799]],0x111115,'black');
    turn([[97,1795],[95,1803],[91,1805],[89,1804],[87,1799]],silver,'metal');
    turn([[90,1801],[87,1803],[84,1796]],0x242422,'black');
    // Recessed parabolic reflector, rolled filament holder and tungsten bulb.
    // The faceted bowl remains visible as the camera moves past the glass.
    turn([[86,1800],[81,1793],[67,1781],[51,1770],[33,1761],[19,1757]],0xdedcd4,'metal',24);
    turn([[20,1755],[19,1762],[16,1764],[11,1762]],0x433e32,'black',16);
    turn([[12,1761],[12,1775],[10,1778]],0xa9a697,'metal',12);
    turn([[10,1777],[12,1782],[11,1790],[7,1795],[.01,1796]],0xeed89f,'lens',14);
    turn([[7,1795],[6,1797],[.01,1798]],0x969388,'metal',10);
    turn([[88,1800],[80,1805],[58,1812],[29,1816],[.01,1817]],0xe7e5d9,'lamp');

    // Combined corner lamp. Taper the moulded diffuser towards the wheel.
    const signal=(u,y,z)=>p(side*(674+u+.056*(y-684)),y,
      z-.12*u-.003*u*u-.00041*(y-684)**2);
    grid([[573,38,1772],[578,46,1788],[584,49,1794],[782,49,1794],
      [790,46,1788],[793,36,1772]].map(([y,w,z])=>
      [-1,-.88,.88,1].map(u=>signal(u*w,y,z-10*u**8))),0x101114,'black');
    for(const [lo,hi,color,prism] of [[650,781,0xef6011,0xd44108],[586,646,0xffcb78,0xffe2a5]]){
      const heights=[lo,lo+4,lo+10,(lo+hi)/2,hi-10,hi-4,hi];
      grid(heights.map((y,j)=>{
        const w=[34,39,41,41,41,39,34][j];
        const z=[1794,1804,1808,1809,1808,1804,1794][j];
        return [-1,-.94,-.7,0,.7,.94,1].map(u=>signal(w*u,y,z-11*u**12));
      }),color,'lens');
      for(let i=-5;i<=5;i++){
        const u=i*6.4;
        grid([lo+7,(lo+hi)/2,hi-7].map((y,j)=>{
          const z=j===1?1810:1807;
          return [signal(u-1.32,y,z-.6),signal(u-.33,y,z+1.3),signal(u+1.23,y,z-.3)];
        }),prism,'lens');
      }
    }
    for(const y of [597,770]){
      const [x,cy,z]=signal(0,y,1811);
      deposit(new T.CircleGeometry(.0036,10).rotateY(PI).translate(x,cy,z),0x61534b,'metal');
      box(x,cy,z-.0006,.0055,.001,.0007,0,0x1e1713,'black',0,0,.86*side);
    }
  }
  // Chrome follows the measured plan of the bumper. End caps wrap back
  // around the fenders. The bumper is gently barrelled, not a straight pipe.
  const bar=mirror([[0,1847],[210,1845],[391,1843],[510,1841],[620,1839],
    [668,1835],[699,1829],[720,1819],[735,1801],[744,1774],[749,1738],[751,1654],[753,1559]]);
  grid(bar.map(([x,z],i)=>{
    const l=bar[Math.max(0,i-1)],r=bar[Math.min(i+1,bar.length-1)];
    const a=Math.atan2(r[1]-l[1],r[0]-l[0]);
    return [[-52,515],[-26,527],[-13,526],[-4,518],[0,489],[1,463],[-4,438],
      [-10,415],[-18,402],[-26,396],[-46,396]]
      .map(([d,y])=>p(x-sin(a)*d,y+6*(x/754)**4,z+cos(a)*d));
  }),0xd7d8d9,'metal');
  for(const side of [-1,1]){
    box(side*.736,.467,-1.559,.036,.119,.021,.009,trim,'black');
    // A rolled carriage bolt sits inside a dark washer on the wraparound.
    deposit(new T.CircleGeometry(.008,10).rotateY(side*PI/2).translate(side*.753,.468,-1.608),trim,'black');
    deposit(new T.CylinderGeometry(.0065,.005,.005,6).rotateZ(PI/2).translate(side*.755,.468,-1.608),0x9b968a,'metal');
    // Convex overriders and the dark brackets behind the rolled edge.
    grid([[364,4,11,1857],[370,25,33,1861],[388,38,41,1860],[418,40,43,1857],
      [465,32,41,1851],[507,29,40,1842],[542,31,38,1830],[552,26,28,1826],[555,5,5,1825]]
      .map(([h,w,d,z])=>stations(12,t=>{
        const u=cos(t*tau),v=sin(t*tau);
        return p(side*(399+w*Math.sign(u)*abs(u)**.65),h,z+d*Math.sign(v)*abs(v)**.67);
      })),0x17171a,'black');
    grid([[385,1898,13],[394,1901,18],[416,1901,19],[461,1895,16],[509,1883,14],[536,1871,12]]
      .map(([y,z,w])=>[p(side*(399-w),y,z-4),p(side*(399-w*.9),y,z),
        p(side*(399+w*.9),y,z),p(side*(399+w),y,z-4)]),0x272729,'black');
    box(side*.393,.439,-1.753,.052,.063,.145,.006,gasket,'black');
  }
}

export function wheel() {
  const b=batch(true);
  // Preserve the tyre and polished cap outlines. Stamped contours need fewer
  // samples near the centre, and none behind the opaque dish.
  function spin(section,c,finish,n=32) {
    b.grid(section.map(([x,r])=>stations(n,t=>[x,r*cos(t*tau),r*sin(t*tau)])),c,finish);
  }
  spin([[-.06,.165],[-.087,.23],[-.081,.285],[-.059,.304],
    [.06,.304],[.077,.295],[.09,.256],[.09,.206],[.073,.165]],0x37373a,'black',44);
  // Saw-tooth tread ribbons. Undersides are embedded in the carcass.
  for(let i=0;i<36;i++){
    const a=tau*i/36;
    for(const d of [-1,1]){
      b.grid([[.002,.307,.052],[.052,.31,-.012],[.076,.297,-.019]].map(([x,r,shift])=>
        [-.053,.053].map(v=>[x*d,r*cos(a+shift+v),r*sin(a+shift+v)])),0x474745,'black');
    }
  }
  spin([[-.064,.168],[.076,.174],[.086,.168],[.052,.127],[.071,.118]],0x898780,'paint');
  spin([[.079,.176],[.088,.172],[.08,.165]],0xbab6ae,'metal');
  // Tangential oval slots, dark centres and stamped metal lips.
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    const rim=size=>stations(10,t=>{
      const angle=a+size*.18*cos(t*tau),r=.14+size*.007*sin(t*tau);
      return [.052+.79*(r-.127)+.002,r*cos(angle),r*sin(angle)];
    });
    const slit=rim(1);
    b.grid([slit,rim(1.25)],0x747271,'metal');
    b.grid([slit.slice(0,6),slit.slice(5).reverse()],0x171619,'black');
  }
  b.deposit(new T.CylinderGeometry(.004,.005,.025,6,1,true).rotateZ(PI/2).translate(.08,.136,.05),gasket,'black');
  b.box(.088,-.17,0,.009,.016,.027,0,0x74695d,'metal');
  spin([[.068,.115],[.077,.121],[.083,.111],[.104,.078],[.115,.045],
    [.109,.041],[.114,.033],[.116,.0001]],silver,'metal',44);
  const model=new T.Group();
  b.build(model);
  return model;
}

function badges(root,b) {
  // Period single-row front and two-row rear registration, plus the grille badge.
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=640;
  const c=canvas.getContext('2d'),ink='#19191b';
  c.textAlign='center';
  function frame(x,y,w,h){
    const enamel=c.createLinearGradient(x,y,x,y+h);
    enamel.addColorStop(0,'#cacbc9');enamel.addColorStop(.16,'#eeeef0');
    enamel.addColorStop(.76,'#dddedc');enamel.addColorStop(1,'#bebbb2');
    c.fillStyle=enamel;c.fillRect(x,y,w,h);
    c.lineWidth=7;c.beginPath();c.roundRect(x+9,y+9,w-18,h-18,17);
    c.shadowColor='rgba(10,9,5,.52)';c.shadowBlur=3;c.shadowOffsetY=3;
    c.strokeStyle=ink;c.stroke();c.shadowBlur=c.shadowOffsetY=0;
    c.fillStyle=ink;
  }
  function row(text,x,y,width,size){
    // Letterforms follow the narrow, monoline strokes on the two
    // photographed registration plates. Coordinates on a 64 x 100 grid.
    const paths={
      'Х':'M6 6L58 94M6 94L58 6',
      '7':'M5 20V6H59V11L20 94',
      '5':'M56 6H10L8 47Q19 39 32 39Q57 39 57 61V75Q57 94 32 94Q8 94 7 77',
      '3':'M7 23Q9 6 32 6Q57 6 57 25Q57 48 34 48H27M34 48Q58 48 58 70Q58 94 32 94Q9 94 6 77',
      'Н':'M7 6V94M57 6V94M7 48H57',
      'У':'M5 6L31 62H37M58 6L29 83Q25 94 16 94H10',
      '1':'M16 25L38 6V94',
      '4':'M45 94V6H42L5 65V68H59'
    };
    const step=width/text.length;
    for(let i=0;i<text.length;i++){
      const glyph=paths[text[i]];
      if(!glyph){
        c.font='600 '+size+'px Arial';c.fillText(text[i],x+step*(i+.5),y,step*.92);
        continue;
      }
      const h=size*.744,w=Math.min(step*.8,h*.745);
      c.save();
      c.translate(x+step*(i+.5)-w/2,y-h);c.scale(w/64,h/100);
      c.strokeStyle=ink;c.lineWidth=12;c.lineJoin='round';c.lineCap='square';
      c.stroke(new Path2D(glyph));c.restore();
    }
  }
  frame(0,0,1024,224);
  c.fillRect(748,4,6,209);
  row('Х',64,177,92,151);row('753',161,177,347,190);row('НУ',515,177,192,151);
  row('154',765,129,198,134);row('RUS',779,188,119,54);
  for(let i=0;i<3;i++){
    c.fillStyle=['#fff','#1e52a2','#af252a'][i];c.fillRect(906,143+i*16,76,16);
  }
  frame(0,234,574,403);
  c.fillRect(272,436,5,196);c.fillRect(272,436,300,5);
  row('Х',47,415,107,171);row('753',173,415,344,201);
  row('НУ',30,600,208,184);row('154',302,563,233,142);row('RUS',342,611,154,48);
  // Slanted cast emblem with chromed strokes on a dark recessed panel.
  c.fillStyle='#151619'; c.fillRect(600,236,411,158);
  const shine=c.createLinearGradient(0,256,0,376);
  for(const [u,col] of [[0,'#909395'],[.29,'#fffefc'],[.5,'#b8bbbc'],[1,'#767a83']])shine.addColorStop(u,col);
  c.save();c.transform(1,0,-.39,1,123,0);
  c.fillStyle=shine;
  c.fill(new Path2D('M638 260H675V320L726 260H769V367H731V302L679 367H638Z M779 260H821L853 301V260H891V301L924 260H965L920 311L968 367H923L891 325V367H853V325L821 367H776L824 311Z'));
  c.restore();
  // Text and rim are proud of the enamel. Height uses a separate monochrome
  // impression of the markings, prior to adding low-contrast salt flecks.
  const stamp=document.createElement('canvas');
  stamp.width=canvas.width;stamp.height=canvas.height;
  const im=stamp.getContext('2d');
  im.filter='invert(1) blur(1px)';im.drawImage(canvas,0,0);
  const bumpMap=new T.CanvasTexture(stamp);
  let seed=113;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<12000;i++){
    const x=rand()*1024,y=rand()*640;
    if(y>224&&x>574)continue;
    c.fillStyle='rgba(56,38,18,'+(.03+rand()*.28)+')';
    c.fillRect(x,y,.42+3*rand()**6,.6+rand()**5*3.6);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,bumpMap,bumpScale:.00058,roughness:.4,metalness:.17});
  function plane(w,h,y,z,x0,y0,x1,y1){
    const geo=new T.PlaneGeometry(w,h),uv=geo.attributes.uv;
    for(let i=0;i<4;i++){
      const u=uv.getX(i),v=uv.getY(i);
      uv.setXY(i,(x0+(x1-x0)*u)/1024,1-(y1+(y0-y1)*v)/640);
    }
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(0,y,z);mesh.rotation.y=z>0?0:PI;
    root.add(mesh);
  }
  b.box(0,.456,-1.852,.54,.125,.018,.008,gasket,'black');
  b.box(0,.718,2.178,.296,.209,.012,.006,edge);
  for(const d of [-1,1]){
    for(const [a,y,z,s] of [[.246,.454,-1.863,-1],[.113,.8,2.186,1]]){
      const x=a*d;
      b.deposit(new T.CircleGeometry(.0078,12).rotateY(s<0?PI:0).translate(x,y,z+.0003*s),0x3b3a36,'black');
      b.deposit(new T.CylinderGeometry(.005,.0062,.0036,6).rotateX(PI/2*s)
        .translate(x,y,z+.0021*s),0x999993,'metal');
      b.box(x,y,z+.004*s,.007,.0015,.0005,0,gasket,'black',0,0,.43*s*d);
    }
  }
  // A thin return around each cut edge prevents the decal from floating.
  for(const [w,h,y,z,s] of [[.52,.112,.456,-1.863,-1],[.289,.204,.718,2.186,1]]){
    b.box(0,y,z-.0019*s,w+.002,h+.002,.003,0,0x9a9b97,'metal');
  }
  b.box(0,.670,-1.826,.099,.034,.0025,0,0x90908a,'metal');
  plane(.52,.112,.456,-1.863,1,1,1023,223);
  plane(.289,.204,.718,2.186,1,235,573,636);
  plane(.095,.031,.670,-1.828,601,237,1010,393);
}

export function pickupShell(){
  const b=batch();
  body(b);cab(b);face(b);
  rearLampPressings(b);
  return b;
}

export function createPickup(root) {
  const b=pickupShell();
  badges(root,b);
  b.build(root,null,true);
  const taillights=rearLamps(root);
  const panes=new T.MeshStandardMaterial({color:0x111922,roughness:.102,metalness:.32,
    opacity:.65,transparent:true,side:T.DoubleSide,depthWrite:false,envMapIntensity:1.24});
  panes.forceSinglePass=true;
  const glass=batch();
  glass.usePickupProfiles();
  buildPanels(glass,true);
  glass.build(root,panes);

  // Reuse the same three finish batches for all four wheels. Mirroring via
  // rotation keeps every instance right handed, also when steering.
  const rolling=wheel().children.map(source=>{
    const mesh=new T.InstancedMesh(source.geometry,source.material,4);
    mesh.name='wheel-'+source.name;
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    root.add(mesh);
    return mesh;
  });
  pickupFinish(root);
  const transform=new T.Object3D();
  let angle=0,prevAngle,prevSteer;
  function update(s,dt=0,view){
    taillights(s,view);
    angle=(angle-(s.speed||0)*dt/.31)%tau;
    const steer=s.steer||0;
    if(!root.visible || (angle===prevAngle && steer===prevSteer))return;
    prevAngle=angle;prevSteer=steer;
    for(let i=0;i<4;i++){
      const side=i%2?1:-1;
      transform.position.set(side*.635,.311,i<2?-1.2:1.2);
      transform.rotation.set(angle*side,(side<0?PI:0)-(i<2?steer:0),0,'YXZ');
      transform.updateMatrix();
      for(const mesh of rolling)mesh.setMatrixAt(i,transform.matrix);
    }
    for(const mesh of rolling)mesh.instanceMatrix.needsUpdate=true;
  }
  update({});
  return update;
}
