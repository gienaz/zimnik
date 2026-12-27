import * as T from 'three'
import {ambient} from './ao.js'
import coatURL from './scanCoat.js'

// Stable object-space fields: road spray, vertical streaks, granular salt.
// All maps share one small texture, with filtered mips for the distant view.
function roadFilm(){
  const n=256,pixels=new Uint8Array(n*n*4)
  let state=7721
  const rand=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  const grid=Float32Array.from({length:n*n},rand)
  function noise(x,y){
    const i=x|0,j=y|0,u=x-i,v=y-j
    const row=k=>grid[(k&255)*256+(i&255)]*(1-u)+grid[(k&255)*256+((i+1)&255)]*u
    return row(j)*(1-v)+row(j+1)*v
  }
  for(let i=0;i<n*n;i++){
    const x=i%n,y=i>>8
    let v=0
    for(const [f,s] of [[8,.41],[16,.24],[32,.17],[64,.11],[128,.07]])
      v+=s*noise(x*f/n,y*f/n)
    pixels.set([255*v,255*noise(x,y/32),255*rand(),255*rand()**7],4*i)
  }
  const tex=new T.DataTexture(pixels,n,n)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

// A small exterior probe separates chrome, rubber and the cold glazing from
// the bright rectangular reflection cards used inside the cab. Half float
// preserves the small hot sources when Three filters rough reflections.
function winterProbe(){
  const w=512,h=256,pixels=new Uint16Array(w*h*4)
  const half=T.DataUtils.toHalfFloat
  for(let x=0;x<w;x++){
    const u=x/w
    const ridge=.526+.022*Math.sin(u*56)+.012*Math.sin(u*182)+.021*Math.sin(u*452)
    for(let y=0;y<h;y++){
      const v=y/h
      let cool=.018,warm=0
      if(v<.47){
        const lane=Math.sin(14*u+1.1)*Math.cos(11*u)
        cool=(.15+.29*v)*(.64+.36*lane)
        warm=.055+.08*lane
      }else if(v>ridge){
        cool=.12+.42*(v-.5)+.03*Math.cos(u*17)
        cool+=1.65*Math.exp(-(((v-.69+.06*Math.sin(17*u))/.036)**2))*Math.max(0,Math.sin(27*u))
      }else if(v>.489&&v<.514&&x%15<6&&Math.sin(x*.425)>.2){
        warm=1.72
      }
      for(const [a,b,power] of [[.061,.662,8],[.305,.733,6],[.535,.637,15],[.884,.686,9]]){
        warm+=power*Math.exp(-(((u-a)/.012)**2)-((v-b)/.014)**2)
      }
      const i=4*(y*w+x)
      pixels[i]=half(.7*cool+warm);pixels[i+1]=half(.84*cool+.66*warm)
      pixels[i+2]=half(cool+.33*warm);pixels[i+3]=half(1)
    }
  }
  const env=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.needsUpdate=true
  return env
}

const surface=`
  vec3 p=panelPoint;
  vec3 a=abs(panelNormal);
  vec2 uv1=vec2(p.z+p.x*.83,p.y+p.x*.67-p.z*.061);
  vec4 grain=texture2D(film,uv1*2.15);
  vec4 stain=texture2D(film,uv1*.85+vec2(.23,.63));
  float age=grain.r*.44+stain.r*.56;
  float sideY=p.x>0. ? 2. : 1.;
  float coatSide=texture2D(scanWear,vec2(.5+p.z/4.8,(sideY+p.y*.5)/3.)).r;
  float coatTop=texture2D(scanWear,vec2(.5+p.z/4.8,(1.-p.x)/6.)).r;
  // Do not transfer the van's removable canopy seam, door fittings or lock.
  float painted=smoothstep(.72,.782,abs(p.x))*(1.-smoothstep(.755,.849,p.y));
  float end=1.-smoothstep(.485,.57,p.y);
  painted*=mix(1.,end,smoothstep(.24,.44,p.z));
  painted*=smoothstep(.045,.103,abs(p.z+.55-.10*(p.y-.55)));
  painted*=1.-smoothstep(.635,.735,p.y)*step(.035,p.z);
  float wear=mix(.815,coatSide,painted);
  wear=mix(wear,coatTop,smoothstep(.47,.94,a.y));
  wear=clamp(.817-wear,-.15,.69);
  float rim=abs(length(vec2(abs(p.z)-1.2,p.y-.335))-.373);
  float arch=exp(-rim*20.)*smoothstep(.67,.79,abs(p.x));
  float kick=smoothstep(.02,.39,min(abs(p.z)-1.2,p.z+.75));
  float low=1.-smoothstep(.24,.71,p.y+.08*(age-.5));
  float run=smoothstep(.35,.79,stain.g)*(.034+low*.18)*a.x;
  float dirt=clamp((low*(.43+.15*kick)+arch*.44+run+.045)*(.12+age*1.29+grain.a*.8)+wear*.88,0.,.84);
  float bed=step(.435,p.z)*step(p.z,2.095)*step(abs(p.x),.724);
  float joints=min(min(abs(.724-abs(p.x)),abs(.45-p.z)),abs(p.z-2.09));
  float frost=bed*smoothstep(.63,.71,p.y+.065)*smoothstep(.36,.67,age+.24*exp(-joints*16.));
  float up=smoothstep(.61,.93,a.y);
  float snow=clamp(up*(frost+smoothstep(.55,.7,age+grain.a*.04)*.43)+
      (arch+low*.31)*smoothstep(.65,.94,grain.b+age*.32)*.73,0.,1.);
  float chip=step(.74,grain.a)*smoothstep(.5,.71,age)*smoothstep(.32,.56,arch+low*.6);
  vec3 salt=mix(vec3(.125,.105,.082),vec3(.49,.46,.415),smoothstep(.32,.67,age));
  diffuseColor.rgb*=.91+.12*age-.36*wear;
  diffuseColor.rgb=mix(diffuseColor.rgb,salt,dirt);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.168,.082,.033),chip);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.853,.91,1.)*(.84+grain.b*.17),snow);
  float cavity=bed*(1.-smoothstep(.69,.975,p.y))*(.1+.32*exp(-joints*10.));
  float lid=step(2.16,p.z)*exp(-abs(p.y-.854)*25.)*(1.-smoothstep(.12,.173,abs(p.x)));
  diffuseColor.rgb*=1.-cavity-.49*lid;
  roughnessFactor=clamp(.204+dirt*.56+snow*.57+grain.r*.09,.23,.92);
`
const signal=`
  if(abs(panelPoint.x)>.622 && panelPoint.z < -1.76){
    vec2 q=(vec2(abs(panelPoint.x),panelPoint.y)-vec2(.674,.616))*vec2(19.,27.);
    float hot=exp(-dot(q,q));
    totalEmissiveRadiance+=vec3(1.,.27,.018)*(.22+.62*exp(-q.y*q.y*.18))
      +vec3(1.,.78,.28)*hot*2.3;
  }
  if(panelPoint.z>2.2 && panelPoint.y>.85)totalEmissiveRadiance+=vec3(.84,.69,.38);
`

export function pickupFinish(root){
  const film=roadFilm()
  const wear=new T.TextureLoader().load(coatURL)
  wear.anisotropy=4
  const env=winterProbe()
  for(const mesh of root.children){
    const {geometry:g,material:m,name}=mesh
    if(m.isMeshStandardMaterial)m.envMap=env
    if(name==='glazing'){
      m.envMapIntensity=2.1
      m.metalness=.13
    }
    const colors=g.attributes.color
    if(!colors||name==='glazing')continue
    if(ambient[name]){
      const bytes=atob(ambient[name])
      // The plate frame and badge follow the baked shell in the shared buffer.
      const strength=name==='paint'?.76:.85
      for(let i=0;i<Math.min(bytes.length,colors.count);i++){
        const t=1-strength*(1-bytes.charCodeAt(i)/255)
        colors.setXYZ(i,colors.getX(i)*t,colors.getY(i)*t,colors.getZ(i)*t)
      }
    }
    if(name==='metal'||name==='wheel-metal'){
      m.metalness=.97;m.roughness=.128;m.envMapIntensity=1.47
    }
    if(name==='lamp')m.emissiveIntensity=.16
    if(name!=='paint'&&name!=='lens')continue
    if(name==='paint')m.metalness=.045
    m.customProgramCacheKey=()=> 'pickup-winter-'+name
    m.onBeforeCompile=shader=>{
      const varyings='varying vec3 panelPoint,panelNormal;\n'
      shader.uniforms.film={value:film}
      shader.uniforms.scanWear={value:wear}
      shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npanelPoint=position;panelNormal=normal;')
      shader.fragmentShader='uniform sampler2D film, scanWear;\n'+varyings+shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n'+(name==='paint'?surface:signal))
    }
  }
}
