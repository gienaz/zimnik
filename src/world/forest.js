import * as THREE from 'three';

// Six irregular silhouettes, generated once. Each bough has a dark underside,
// drooping twigs and a broken top layer of settled snow.
export function treeAtlas(random) {
  const canvas=document.createElement('canvas');
  canvas.width=3072; canvas.height=1024;
  const c=canvas.getContext('2d');
  const rand=(a,b)=>a+(b-a)*random();
  function stroke(x,y,X,Y,w,color){
    c.beginPath();c.strokeStyle=color;c.lineWidth=w;
    c.moveTo(x,y); c.lineTo(X,Y); c.stroke();
  }
  function patch(x,y,r,h,color) {
    c.fillStyle=color;
    c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2); c.fill();
  }
  c.lineCap='round';
  for(let tree=0;tree<6;tree++){
    c.save(); c.translate(256+tree*512,0);
    c.beginPath();c.rect(-255,0,510,1024); c.clip();
    if(tree>=3){
      // Bare silver birch, old poplar and low willow with forked winter shoots.
      const birch=tree===3,willow=tree===5
      function branch(x,y,angle,length,width,level){
        if(level<0||y<6||Math.abs(x)>246)return
        const col=birch&&width>4?'#b3afa8':willow?'#4a3936':'#322c29'
        for(let i=0;i<5;i++){
          angle+=rand(-.16,.16)+(willow&&level<2?Math.sign(angle)*.12:-angle*.04)
          const u=x+Math.sin(angle)*length*.2,v=y-Math.cos(angle)*length*.2
          stroke(x,y,u,v,width,col)
          if(width>2)stroke(x-1,y-1,u-1,v-1,width*.27,'#bebfc3')
          if(birch&&width>7)stroke(u-width*.45,v,u+rand(.02,.42)*width,v-2,width*.14,'#2d2b2b')
          width*=.934;x=u;y=v
          if((i===1||i===3)&&level>0)branch(x,y,angle+rand(.29,.91)*(i===1?1:-1),length*rand(.45,.71),width*.51,level-1)
        }
        branch(x,y,angle+rand(-.2,.2),length*.71,width*.8,level-1)
      }
      for(let k=0;k<(willow?6:3);k++)branch(0,1027,rand(-.23,.23),willow?231:309,k===0?28:14,5)
      c.restore();continue
    }
    const base=[950,811,680][tree];
    stroke(0,1024,0,153,16,'#2a201b');
    stroke(-6,1024,-6,345,3,'#674b37');
    for(let i=0;i<170;i++){
      const x=rand(-7,7), y=rand(300,1024);
      stroke(x,y,x+rand(-1,1),y-rand(4,32),rand(.3,2.5),'#161416');
    }
    for(let i=0;i<410;i++){
      const y=(base-12)*(1-i/410)+12+rand(-5,5);
      const side=random()<.5?-1:1;
      const width=20+199*Math.pow(y/base,.82);
      const len=rand(.1,1.05)*width;
      const drop=rand(.15,.54)*len-11;
      const brightness=rand(0,1);
      const needle=brightness>.66?'#37423d':brightness>.28?'#212a24':'#111b17';
      const shadow=brightness>.6?'#566268':'#35424a';
      const snow=brightness>.7?'#d3d7d9':brightness>.36?'#a5aeb7':'#818994';
      const point=t=>[t*side*len,y+drop*t+Math.sin(t*Math.PI)*.1*len];
      const [endX,endY]=point(1);
      stroke(0,y,endX,endY,rand(2,6),'#231f1e');
      const count=Math.ceil(len*.28);
      for(let j=0;j<count;j++){
        const t=j/count,[x,Y]=point(t);
        const size=rand(9,35)*(1-.44*t);
        const X=x+side*size*.53, yy=Y+size;
        stroke(x,Y,X,yy,rand(1,5),needle);
        for(let k=0;k<6;k++){
          const t2=random();
          const xx=x+(X-x)*t2, y2=Y+(yy-Y)*t2;
          stroke(xx,y2,xx+rand(-8,8),y2+rand(4,13),rand(1,3),needle);
        }
      }
      if(random()<.82)for(let j=0;j<count;j++){
        const t=j/count,[x,Y]=point(t);
        if(random()<.27)continue;
        const r=rand(3,10), h=rand(2,7);
        patch(x,Y+2,r,h+2,shadow);
        patch(x,Y-h*.5,r*.92,h,snow);
        if(random()>.7)patch(x-2,Y-h,r*.72,h*.48,'#e3e5ea');
      }
    }
    c.restore();
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.anisotropy=2;
  return tex;
}

export function forest(scene,material,trees) {
  const dummy=new THREE.Object3D()
  const species=Array.from({length:6},()=>[])
  for(const [x,y,z,h,az,i] of trees){
    dummy.position.set(x,y-.25,z)
    dummy.scale.set(h*.49,h,h*.46)
    dummy.rotation.set(.015,az,-.012)
    dummy.updateMatrix()
    species[i].push(dummy.matrix.clone())
  }
  for(const [idx,entries] of species.entries()){
    if(!entries.length)continue
    const geometry=new THREE.BufferGeometry();
    const positions=[],uv=[],indices=[];
    for(let j=0;j<2;j++) {
      const c=Math.cos(j*Math.PI/2)*.5, s=Math.sin(j*Math.PI/2)*.5;
      const k=j*4;
      positions.push(-c,0,-s,c,0,s,c,1,s,-c,1,-s);
      uv.push((idx+.002)/6,0,(idx+.998)/6,0,(idx+.998)/6,1,(idx+.002)/6,1);
      indices.push(k,k+1,k+2,k,k+2,k+3);
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const mesh=new THREE.InstancedMesh(geometry,material,entries.length);
    entries.forEach((m,i)=>mesh.setMatrixAt(i,m));
    scene.add(mesh);
  }
}
