import * as T from 'three';

// Small, deterministic, local material maps. The salt mask is laid out in metres
// over an elevation of the vehicle so grime stays below the belt and around tyres.
function sheet(w,h,paint) {
  const surface=document.createElement('canvas');
  surface.width=w; surface.height=h;
  let seed=87124;
  paint(surface.getContext('2d'),w,h,()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const tex=new T.CanvasTexture(surface);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

export function weatheredPaint(){
  return sheet(1536,512,(c,w,h,r)=>{
    c.fillStyle='#f9fafb'; c.fillRect(0,0,w,h);
    function haze(x,y,size,ink,strength,squash=1){
      c.save();
      c.translate(x,y);c.scale(1,squash);
      const g=c.createRadialGradient(0,0,0,0,0,size);
      g.addColorStop(0,ink);g.addColorStop(1,'transparent');
      c.globalAlpha=strength; c.fillStyle=g;c.fillRect(-size,-size,size*2,size*2);
      c.restore();
    }
    const salt=c.createLinearGradient(0,h*.44,0,h*.81);
    salt.addColorStop(0,'rgba(100,87,71,0)');
    salt.addColorStop(.65,'rgba(122,110,90,.11)');
    salt.addColorStop(1,'rgba(104,94,78,.41)');
    c.fillStyle=salt;c.fillRect(0,0,w,h);
    for(let i=0;i<340;i++)haze(w*r(),h*r(),15+r()*67,r()<.5?'#bfafa0':'#ffffff',.018+.058*r());
    for(let i=0;i<450;i++){
      const x=w*r(),y=h*(.4+.45*r());
      haze(x,y,1+r()*5,'#786750',.02+.09*r(),r()*19);
    }
    for(const sign of [-1,1]){
      const cx=w*(.5+sign*1.2/4.8);
      for(let i=0;i<270;i++){
        const a=r()*Math.PI,d=115+r()**2*46;
        const x=cx+d*Math.cos(a),y=h*(1-.338/1.6)-d*Math.sin(a);
        haze(x,y,3+14*r(),'#685443',.05+.16*r(),1+r());
      }
    }
    for(let i=0;i<31000;i++){
      const x=r()*w,y=r()*h;
      const kick=Math.max(0,(y/h-.46)*2.4);
      c.fillStyle=i%3?'#786351':'#ffffff';
      c.globalAlpha=.04+r()**3*(.11+kick*.61);
      c.fillRect(x,y,.4+r()**3*2,.61+r()**5*(1+kick*8));
    }
    // Tiny stone strikes collect along the lower folded return.
    for(let i=0;i<450;i++){
      const x=r()*w,y=h*(.77+r()*.035);
      c.fillStyle='#765440';c.globalAlpha=r()*.68;
      c.fillRect(x,y,1+r()**2*8,r()*2);
    }
  });
}

export function flutedReflector(pickup=false){
  // Pressed diffuser on the pickup is actual transparent glass in front of
  // the bowl. These cells are its optical pattern, not a picture of a lamp.
  if(pickup)return sheet(512,512,(c,w,h,r)=>{
    c.translate(w/2,h/2);
    const band=c.createLinearGradient(0,-256,0,256);
    for(const [t,col] of [[0,'#393e46'],[.12,'#abb6bb'],[.28,'#626465'],[.47,'#21232b'],
      [.53,'#767779'],[.57,'#b1ada0'],[.62,'#666969'],[.76,'#bdbbb1'],[.95,'#535351'],[1,'#202630']])
      band.addColorStop(t,col);
    c.fillStyle=band;c.fillRect(-256,-256,512,512);
    // Slightly wider asymmetric prisms in the lower passing-beam field.
    const rows=[-246,-191,-159,-100,-46,17,83,127,181,237];
    for(let j=0;j<rows.length-1;j++){
      const y=rows[j],height=rows[j+1]-y;
      for(let x=-244;x<244;){
        const outer=Math.abs(x)>156;
        const width=outer?8:[11,15,18,19,16,22,20,16,10][j];
        const prism=c.createLinearGradient(x,y,x+width,y);
        const brightness=.2+r()*.23;
        prism.addColorStop(0,'rgba(10,17,26,.4)');
        prism.addColorStop(.10,'rgba(11,23,33,.16)');
        prism.addColorStop(.23,'rgba(247,254,252,'+brightness+')');
        prism.addColorStop(.36,'rgba(196,238,239,.12)');
        prism.addColorStop(.73,'rgba(25,29,40,.08)');
        prism.addColorStop(.94,'rgba(8,15,21,.38)');
        prism.addColorStop(1,'rgba(245,253,248,.47)');
        c.fillStyle=prism;c.fillRect(x,y,width,height);
        c.fillStyle='rgba(255,255,250,.18)';c.fillRect(x,y+1,width,1.6);
        c.fillStyle='rgba(18,22,27,.43)';c.fillRect(x,y,width,1.3);
        x+=width;
      }
    }
    for(let i=0;i<142;i++){
      c.rotate(Math.PI/71);
      c.fillStyle='rgba(211,221,225,.55)';c.fillRect(-1.5,227,3,26);
      c.fillStyle='rgba(23,33,40,.71)';c.fillRect(2,228,2,24);
    }
    for(const [rad,tint,line] of [[254,'#2e3234',6],[249,'#b3b6aa',4],[241,'#595959',5],
      [233,'#c4cdca',2],[228,'#14161d',3],[224,'#d7d9d1',2]]){
      c.beginPath();c.arc(0,0,rad,0,2*Math.PI);c.strokeStyle=tint;c.lineWidth=line;c.stroke();
    }
    c.save();
    c.scale(-1,1);c.textAlign='center';c.font='bold 13px Arial';
    c.fillStyle='#353b3e';c.fillText('ФГ 140   •   СССР',0,173);
    c.fillStyle='#d8d8d4';c.fillText('ФГ 140   •   СССР',0,172);
    c.restore();
    for(let i=0;i<7;i++){
      const a=-2.64+.33*r();
      c.lineWidth=.5+3*r();c.strokeStyle='rgba(250,252,241,.54)';
      c.beginPath();c.arc(0,0,171+39*r(),a,a+.5*r());c.stroke();
    }
  });
  return sheet(384,384,(c,w,h,r)=>{
    const radius=w/2; c.translate(radius,radius);
    const bowl=c.createLinearGradient(0,-radius,0,radius);
    for(const [t,s] of [[0,'#555864'],[.09,'#d3d2c9'],[.24,'#818384'],[.48,'#474952'],
      [.56,'#8f9599'],[.67,'#f9faf9'],[.87,'#cdcdbe'],[1,'#606362']])bowl.addColorStop(t,s);
    c.fillStyle=bowl;c.fillRect(-radius,-radius,w,h);
    for(let i=-17;i<17;i++){
      c.fillStyle='rgba(255,255,250,'+(.04+r()*.15)+')';
      c.fillRect(i*12,-radius,4,h);
      c.fillStyle='rgba(10,18,32,.18)';c.fillRect(i*12+5,-radius,2,h);
    }
    c.strokeStyle='rgba(52,54,57,.35)'; c.lineWidth=2;
    for(let i=-3;i<=3;i++) {
      c.beginPath(); c.moveTo(-radius,42*i);c.lineTo(radius,42*i);c.stroke();
    }
    for(let i=0;i<128;i++){
      c.rotate(Math.PI/64);
      c.fillStyle='rgba(255,252,230,.35)';
      c.fillRect(-2,156,3,36);
    }
    for(const [rad,tint] of [[47,'#606366'],[42,'#a6aaa6'],[35,'#494c51'],[23,'#e2e2d8'],[14,'#fffceb']]){
      c.fillStyle=tint;c.beginPath();c.arc(0,0,rad,0,Math.PI*2);c.fill();
    }
    c.lineWidth=6; c.strokeStyle='#f9faff';
    c.beginPath(); c.arc(0,0,159,-2.23,-1.22);c.stroke();
    c.lineWidth=3;c.beginPath(); c.arc(0,0,118,.63,2.48); c.stroke();
  });
}

export function sidewall(){
  return sheet(512,512,(c,w,h,r)=>{
    c.translate(w/2,h/2);
    c.fillStyle='#d4d3d2';c.fillRect(-256,-256,512,512);
    for(const [radius,color,line] of [[149,'#7f8082',7],[156,'#f0ece7',2],[162,'#939391',2],
      [207,'#929190',3],[214,'#fffaf2',2],[223,'#acaaaa',5],[231,'#83807e',3]]){
      c.beginPath();c.strokeStyle=color;c.lineWidth=line;
      c.arc(0,0,radius,0,Math.PI*2);c.stroke();
    }
    for(let i=0;i<144;i++){
      c.rotate(Math.PI/72);c.fillStyle='#85807c';c.fillRect(-1,217,2,11);
    }
    c.textAlign='center';c.font='bold 25px Arial';
    for(const text of ['С Е В Е Р  1 3','1 6 5 / 8 0  R 1 3']){
      c.save(); c.rotate(-text.length*.05);
      for(const ch of text){
        c.rotate(.10);
        c.fillStyle='#686460';c.fillText(ch,0,-174);
        c.fillStyle='#fffaf0';c.fillText(ch,-1,-176);
      }
      c.restore();c.rotate(Math.PI);
    }
    c.globalAlpha=.28;c.fillStyle='#8d8071';
    for(let i=0;i<2100;i++)c.fillRect(r()*512-256,r()*512-256,2,1+r()*3);
  });
}
