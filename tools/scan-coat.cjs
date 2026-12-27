// Orthographic material transfer from Mikhail Volkov's IZH-2715 (CC BY).
// Inputs are the author's OBJ and the four corresponding UDIM tiles.
// Run from Zimnik with node tools/scan-coat.cjs path-to-sketchfab.zip (jszip, sharp).
const fs=require('node:fs'),sharp=require('sharp'),Zip=require('jszip')
async function bake(){
  const archive=await Zip.loadAsync(fs.readFileSync(process.argv[2]))
  const z=await Zip.loadAsync(await archive.file('source/Pirozhok-200k-4t.zip').async('nodebuffer'))
  const verts=[null],uv=[null],triangles=[],tiles=[]
  for(let i=1;i<=4;i++){
    const data=await z.file('Pirozhok-200k-4t.100'+i+'.jpg').async('nodebuffer')
    tiles.push(await sharp(data).removeAlpha().raw().toBuffer({resolveWithObject:true}))
  }
  let tile
  const obj=await z.file('Pirozhok-200k-4t.obj').async('string')
  for(const line of obj.split(/\r?\n/)){
    const [key,...args]=line.split(' ')
    if(key==='v'){
      const [x,y,z]=args.map(Number)
      verts.push([(z+4.55)*.91185,.311+(y+.421+.0129*(x-.23)+.012*(z+4.55))*.91185,(.23-x)*.91185])
    }
    if(key==='vt')uv.push(args.map(Number))
    if(key==='usemtl')tile=Number(args[0].slice(-1))-1
    if(key==='f')triangles.push([tile,...args.map(q=>q.split('/').map(Number))])
  }
  function render(side){
    const w=1536,h=640,scale=320
    const depth=new Float32Array(w*h).fill(-1e4),data=Buffer.alloc(w*h*3)
    const pts=verts.map(p=>p&&[w/2+p[2]*scale,side?h-p[1]*scale:h/2+p[0]*scale,side?side*p[0]:p[1]])
    for(const [n,a,b,c] of triangles){
      const [x,y,z]=pts[a[0]],A=pts[b[0]],B=pts[c[0]]
      const [u,v]=uv[a[1]],U=uv[b[1]],V=uv[c[1]]
      const ax=A[0]-x,ay=A[1]-y,bx=B[0]-x,by=B[1]-y
      const det=ax*by-bx*ay
      if(Math.abs(det)<.001)continue
      const x0=Math.max(0,Math.ceil(x+Math.min(0,ax,bx))),x1=Math.min(w-1,Math.floor(x+Math.max(0,ax,bx)))
      const y0=Math.max(0,Math.ceil(y+Math.min(0,ay,by))),y1=Math.min(h-1,Math.floor(y+Math.max(0,ay,by)))
      const tex=tiles[n],{width,height}=tex.info
      for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){
        const l=((i-x)*by-(j-y)*bx)/det,r=(ax*(j-y)-ay*(i-x))/det
        if(l<0||r<0||r+l>1)continue
        const at=j*w+i,t=z+l*(A[2]-z)+r*(B[2]-z)
        if(t<=depth[at])continue
        depth[at]=t
        const tx=Math.round((width-1)*(u+l*(U[0]-u)+r*(V[0]-u)-n))
        const ty=Math.round((height-1)*(1-v-l*(U[1]-v)-r*(V[1]-v)))
        const k=3*(ty*width+tx)
        for(let channel=0;channel<3;channel++)data[at*3+channel]=tex.data[k+channel]
      }
    }
    return sharp(data,{raw:{width:w,height:h,channels:3}})
  }
  const strips=[]
  for(const side of [1,-1,0]){
    const projection=render(side)
    await projection.clone().resize(900).png().toFile('proof/scan'+side+'.png')
    // Remove large-scale illumination baked into the photogrammetry. Discard
    // deep cavities and glass. Retain salt runs, chipped paint and edge stains.
    const pixels=await projection.clone().removeAlpha().raw().toBuffer()
    const mean=await projection.blur(14).raw().toBuffer()
    const out=Buffer.alloc(1536*640,208)
    for(let i=0;i<out.length;i++){
      const j=i*3,z=((i%1536)-768)/320,y=2-(i/1536|0)/320
      const luminance=pixels[j+1],difference=luminance-mean[j+1]
      if(side){
        if(y>1.49||y<.32||z< -1.795||z>2.095)continue
        if(y>.986&&(z>.443||z<.289))continue
        if(y>.744&&y<.837&&z>.04&&z<.284)continue
        if(Math.abs(z+1.2)<.39&&y<.36+Math.sqrt(.39**2-(z+1.2)**2))continue
        if(Math.abs(z-1.2)<.416&&y<.33+Math.sqrt(.416**2-(z-1.2)**2))continue
      }else if(z>.333||z< -1.79||z> -1.08&&z<-.397||Math.abs(y-1)>.654)continue
      if(luminance<46||mean[j+1]<73)continue
      const dirt=.39*(luminance-162)+difference*1.45-.48*Math.max(0,pixels[j]-pixels[j+2]-5)
      out[i]=Math.max(34,Math.min(252,212+dirt))
    }
    strips.push(out)
  }
  const tex=await sharp(Buffer.concat(strips),{raw:{width:1536,height:1920,channels:1}})
    .resize(1280,1600).webp({quality:84}).toBuffer()
  const credit='// Derived surface wear from Mikhail Volkov / mgv, IZH-2715 (CC BY 4.0). See README.\n'
  fs.writeFileSync('src/pickup/scanCoat.js',credit+'export default "data:image/webp;base64,'+tex.toString('base64')+'"\n')
  console.log('Baked wear atlas:',tex.length,'bytes')
}
bake().catch(err=>{console.error(err);process.exitCode=1})

