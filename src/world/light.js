import * as THREE from 'three';
import {facadeAtlas} from './facades.js'

// Four independent bands of seamless noise. The texture is shared by every snow surface.
function snowNoise(random) {
  const N=512, data=new Uint8Array(N*N*4);
  for (const [channel,n] of [16,48,137,N].entries()){
    const grid=Float32Array.from({length:n*n},()=>random()*255);
    const read=(x,y)=>grid[(y%n)*n+x%n];
    const blend=t=>t*t*(3-2*t);
    for(let y=0; y<N; y++){
      const v=y*n/N,j=v|0,b=blend(v-j);
      for(let x=0; x<N; x++){
        const u=x*n/N,i=u|0,a=blend(u-i);
        data[(y*N+x)*4+channel]=(read(i,j)*(1-a)+read(i+1,j)*a)*(1-b)
                  +(read(i,j+1)*(1-a)+read(i+1,j+1)*a)*b;
      }
    }
  }
  const tex=new THREE.DataTexture(data,N,N,THREE.RGBAFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter; tex.anisotropy=4;
  tex.needsUpdate=true;
  return tex;
}

// A single packed material tile: signed slope in RG, roughness in B, micro AO in A.
// Derivatives wrap at the seam. The height field uses the same frozen aggregate
// that colours the road and carries no additional network payload.
function frostMaterial(noise) {
  const {width:n,data:source}=noise.image;
  const packed=new Uint8Array(source.length);
  const read=(x,z)=>{
    const k=4*((x+n)%n+n*((z+n)%n));
    return .62*source[k+2]+.28*source[k+1]+.10*source[k+3];
  };
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const k=(z*n+x)*4,h=read(x,z);
    const l=read(x-1,z),r=read(x+1,z),d=read(x,z+1),u=read(x,z-1);
    packed[k]=127.5+.49*(l-r);
    packed[k+1]=127.5+.49*(u-d);
    packed[k+2]=53+.62*source[k]+.15*h;
    packed[k+3]=255-Math.min(95,Math.max(0,(l+r+d+u)*.25-h)*1.65);
  }
  const map=new THREE.DataTexture(packed,n,n,THREE.RGBAFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.magFilter=THREE.LinearFilter;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map;
}
const vertexShader=`
uniform vec3 lamps[6], lampRGB[6];
#ifdef FACADE
  attribute vec3 modulesInfo;
  varying vec3 layoutInfo;
#endif
varying vec3 wp, wn;
varying vec2 tex;
varying vec3 lamp;
#ifdef TERRAIN
  attribute vec3 shoulder;
  attribute vec2 wear;
  varying vec2 groundWear;
  varying vec3 road;
#elif defined(PINES)
  varying float tint;
#else
  attribute vec3 pigment;
  varying vec3 paint;
#endif
void main() {
  vec4 p=vec4(position,1.);
  vec3 n=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    n=mat3(instanceMatrix)*n;
  #endif
  wp=(modelMatrix*p).xyz;
  wn=normalize(mat3(modelMatrix)*n);
  tex=uv;
  #ifdef FACADE
    layoutInfo=modulesInfo;
  #endif
  #ifdef TERRAIN
    road=shoulder;
    groundWear=wear;
  #elif defined(PINES)
    tint=fract(222.964*instanceMatrix[3].x);
  #else
    paint=pigment;
  #endif
  lamp=vec3(0.);
  for(int i=0;i<6;i++){
    vec3 dir=lamps[i]-wp;
    float d2=dot(dir,dir);
    float exposure=clamp(dot(wn,dir)*inversesqrt(max(.1,d2)),0.,1.);
    #ifdef PINES
      exposure=.58;
    #endif
    // Downward distribution and a soft cutoff preserve deep gaps between lamps.
    float down=smoothstep(-1.4,2.8,dir.y);
    lamp+=lampRGB[i]*(44.*(.25+.75*exposure)*(.46+.54*down)
          *(1.-smoothstep(205.,990.,d2))/(23.+d2));
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`;

const fragmentShader=`
uniform vec3 origin, along, across, up;
#ifdef TERRAIN
  varying vec2 groundWear;
#endif
uniform vec3 lamps[6], lampRGB[6];
#ifdef FACADE
  varying vec3 layoutInfo;
  uniform sampler2D modules;
  uniform vec2 atlasScale;
#endif
uniform vec4 rival;
uniform sampler2D noiseTex, pineTex, depthTex, frostTex;
uniform mat4 caster;
uniform vec2 pixel;
varying vec3 wp, wn;
varying vec2 tex;
varying vec3 lamp;
#ifdef TERRAIN
  varying vec3 road;
#elif defined(PINES)
  varying float tint;
#else
  varying vec3 paint;
#endif

float visibility() {
  vec4 clip=caster*vec4(wp,1.);
  vec3 p=clip.xyz/clip.w*.5+.5;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.) return .0;
  // Bilinear PCF in texel-centre coordinates. Equal weights made the low
  // beam throw a staircase pattern for metres behind even a narrow post.
  vec2 samplePos=p.xy/pixel-.5;
  vec2 base=(floor(samplePos)+.5)*pixel;
  vec2 t=fract(samplePos);
  float grazing=1.-abs(dot(normalize(wn),normalize(wp-origin)));
  float compare=p.z-(.00054+.0018*grazing*grazing);
  float w=clamp(.6*fwidth(p.z),.00008,.00048);
  vec4 depthValues=vec4(
    texture2D(depthTex,base).x,
    texture2D(depthTex,base+vec2(pixel.x,0.)).x,
    texture2D(depthTex,base+vec2(0.,pixel.y)).x,
    texture2D(depthTex,base+pixel).x);
  vec4 lit=smoothstep(vec4(compare-w),vec4(compare+w),depthValues);
  float visibilityPCF=mix(mix(lit.x,lit.y,t.x),mix(lit.z,lit.w,t.x),t.y);
  // The second headlamp and backscatter fill the edge of the umbra.
  vec2 taper=smoothstep(vec2(0.),vec2(.11,.085),min(p.xy,1.-p.xy));
  return (.16+.84*visibilityPCF)*taper.x*taper.y;
}
float beam(vec3 local,float side) {
  float z=max(local.z,.25);
  vec2 a=vec2(local.x-.62*side,local.y)/z;
  float cut=.008+.034*smoothstep(-.06,.17,a.x);
  float upper=1.-smoothstep(cut-.028,cut+.03,a.y);
  float cone=exp(-3.1*a.x*a.x-9.*pow(abs(a.y+.063),2.));
  float hot=exp(-16.*pow(abs(a.x-.055*side),2.)-90.*pow(abs(a.y+.048),2.));
  return (.76*cone+.39*hot)*(.055+.945*upper);
}

void main(){
  float range=length(wp-cameraPosition);
  if(range>167.) discard;
  vec3 n=normalize(wn);
  vec3 albedo, emission=vec3(0.);
  float glitter=0.;
  #ifdef TERRAIN
    vec4 coarse=texture2D(noiseTex,wp.xz*.043);
    vec4 fine=texture2D(noiseTex,wp.xz*.269);
    vec4 grain=texture2D(noiseTex,wp.xz*1.387);
    vec4 drift=texture2D(noiseTex,tex.yx*vec2(.015,.18));
    vec4 groove=texture2D(noiseTex,tex.yx*vec2(.04,.66));
    float r=tex.x+.065*(drift.g-.5)+.18*(drift.r-.5)+.13*sin(tex.y*.17);
    float mainRoad=1.-smoothstep(1.,2.,road.z);
    float access=smoothstep(2.,3.,road.z);
    float lane=abs(abs(r)-mix(1.42+mainRoad*.34,0.,access));
    float tire=abs(lane-.745);
    float track=(1.-smoothstep(.03,.21,tire+.070*(fine.g-.5)))*(.48+.52*drift.r);
    float hardPack=1.-smoothstep(-.9,.38,road.x+coarse.g*.36);
    float ice=road.y;
    float rut=hardPack*(.38*track+.16*drift.g+.16*groove.r+.12*groove.g);
    float mottling=.29*coarse.r+.18*coarse.g+.13*coarse.b+.21*fine.g+.14*fine.b+.21*grain.g;
    float snow=max(.14,.42+mottling-rut-.20*ice)*(.82+.18*clamp(n.y,.0,1.));
    albedo=vec3(.91,.944,1.)*snow;
    // Salted carriageway, two swept lanes with irregular shoulders and seams
    // of snow between tyres. The same tier also drives the tyre contact model.
    float ploughed=mainRoad*hardPack;
    float salt=.37*coarse.g+.25*drift.r+.20*fine.b+.18*grain.g;
    float edgeDust=.57*smoothstep(-1.5,-.22,road.x);
    float ridge=.13*(1.-smoothstep(.05,.65,abs(r)));
    float dust=smoothstep(.58,.82,salt+edgeDust+ridge-.22*track);
    float asphalt=ploughed*(.91-.84*dust);
    vec3 chip=vec3(.145,.15,.165)*(.52+grain.r*.49+fine.b*.34+grain.g*.33-.39*track);
    albedo=mix(albedo,chip,asphalt);
    albedo*=1.-access*hardPack*vec3(.065,.102,.15);
    // Broken patches of dark aggregate and worn paint visible through the salt.
    // Suppress the centre stripe where a junction folds road UVs over one another.
    vec4 materialSample=texture2D(frostTex,wp.xz*.305+vec2(.3,.7));
    vec2 slope=materialSample.rg*2.-1.;
    float repair=smoothstep(.79,.84,coarse.r*.78+fine.r*.22)*asphalt;
    float abrasion=1.-smoothstep(.48,.72,coarse.b*.33+fine.r*.27+grain.b*.4);
    float stripe=(1.-smoothstep(.045,.09,abs(tex.x)))*step(mod(tex.y,9.),3.);
    float paintMask=asphalt*stripe*abrasion*(1.-smoothstep(.05,.55,fwidth(tex.x)));
    albedo=mix(albedo*(1.-repair*.31),vec3(.68,.66,.60),paintMask*.76);
    // Wet, brown slush at the edge of a ploughed lane and wheel-polished ice.
    float slush=(1.-smoothstep(.27,1.54,abs(road.x+.17)))*smoothstep(.34,.78,.3*drift.g+.4*coarse.g+.3*fine.b);
    float mud=smoothstep(.46,.87,.33*groove.g+.35*coarse.r+.32*fine.g)*track*hardPack;
    albedo*=vec3(1.)-vec3(.21,.31,.43)*min(1.,slush*.92+mud*.61);
    albedo*=mix(.72,1.,materialSample.a);
    float cleared=smoothstep(.18,.86,groundWear.x+.25*(fine.r-.5));
    albedo*=mix(vec3(1.),vec3(.68,.64,.59)*(.61+fine.b*.36+coarse.g*.34),cleared);
    albedo*=1.-.86*groundWear.y;
    float polished=clamp(.72*ice+.36*track+.19*asphalt+.19*slush,0.,1.)*hardPack;
    float rough=clamp(.42+.46*materialSample.b-.44*polished+.06*repair,.16,.96);
    vec2 bump=(fine.rg-.5)*.155+slope*.33+(coarse.gb-.5)*.16;
    n=normalize(n+vec3(bump.x,0.,bump.y)*rough*(1.-.32*asphalt));
    glitter=(smoothstep(.74,.99,fine.a)*.15+smoothstep(.60,.91,grain.b)*.10+
             ice*(.10+.29*coarse.g))*hardPack*(1.-.71*asphalt);
    if(hardPack>.03&&range<72.){
      vec3 viewDir=normalize(wp-cameraPosition);
      vec3 glare=reflect(viewDir,n);
      float fresnel=.052+.49*pow(1.-clamp(-dot(viewDir,n),0.,1.),4.);
      float shine=hardPack*fresnel*(.15+.55*polished+.12*asphalt)*(1.-rough*.6);
      float power=mix(104.,12.,rough);
      for(int i=0;i<2;i++){
        vec3 toLamp=lamps[i]-wp;
        float d2=max(.1,dot(toLamp,toLamp));
        float intensity=pow(clamp(dot(toLamp*inversesqrt(d2),glare),.0,1.),power);
        emission+=lampRGB[i]*intensity*shine*245./(245.+d2);
      }
    }
  #elif defined(PINES)
    vec4 bough=texture2D(pineTex,tex);
    if(bough.a<.39) discard;
    albedo=bough.rgb*(.60+tint*.33);
  #else
    albedo=paint;
    if(max(paint.r,max(paint.g,paint.b))>1.){
      emission=paint;
      albedo=vec3(0.);
    } else {
      vec4 patina=texture2D(noiseTex,vec2(wp.x+wp.z,wp.y)*.148);
      albedo*=.65+.27*patina.g+.26*patina.b;
    }
  #endif
  #ifdef FACADE
    // The canvas starts at top left. local coordinates start at each wall's base.
    float moduleId=layoutInfo.x;
    vec2 cell=fract(tex);
    vec2 id=floor(tex)+floor(layoutInfo.yy+.5);
    float variation=fract(sin(dot(id,vec2(32.131,73.19)))*12445.13);
    // Keep a solid wall behind the door and canopy on the ground floor.
    if(tex.y<1.&&abs(floor(tex.x)-layoutInfo.z)<.1)cell.x*=.135;
    vec2 tile=vec2(mod(floor(moduleId+.5),4.),1./atlasScale.y-1.-floor((moduleId+.5)*.25));
    vec2 loc=(tile+.012+.976*cell)*atlasScale;
    #if __VERSION__ >= 300
      vec3 moduleColor=textureGrad(modules,loc,dFdx(tex)*atlasScale,dFdy(tex)*atlasScale).rgb;
    #else
      vec3 moduleColor=texture2D(modules,loc).rgb;
    #endif
    vec3 trim=moduleId<1.5?mix(vec3(.12,.39,.52),vec3(.91,.87,.77),smoothstep(.06,.18,paint.b)):vec3(.80,.81,.80);
    vec3 glass=vec3(.052,.068,.095);
    if(tex.y<0.)albedo=vec3(.152,.14,.126);
    else{
      albedo=albedo*moduleColor.r+moduleColor.g*trim+moduleColor.b*glass;
      // Interior depth uses the view ray in wall space. Move the back wall
      // and curtain independently while the exterior casing stays fixed.
      if(moduleColor.b>.02){
        vec3 eye=normalize(cameraPosition-wp);
        float nl=abs(dot(eye,n));
        vec2 viewSlope=vec2(dot(eye,vec3(n.z,0.,-n.x)),eye.y)/max(nl,.23);
        vec2 room=cell-viewSlope*(.13+.06*fract(variation*41.));
        vec2 curtain=cell-.033*viewSlope;
        float recess=smoothstep(.0,.1,min(min(room.x,1.-room.x),min(room.y,1.-room.y)));
        float edge=1.-smoothstep(.04,.21,min(abs(curtain.x-.26),abs(curtain.x-.74)));
        float fresnel=pow(1.-min(1.,nl),4.);
        emission+=moduleColor.b*(vec3(.004,.007,.012)+lamp*.066)*(.25+.75*fresnel);
        bool inhabited=abs(moduleId-7.)>.1&&abs(moduleId-12.)>.1&&abs(moduleId-15.)>.1;
        if(variation>.69 && inhabited){
          float folds=.91+.09*sin(curtain.x*99.);
          float blind=step(curtain.y,.54+.53*fract(variation*31.));
          float shade=(.48+.52*texture2D(noiseTex,room*.22+variation).g)*folds*(.21+.79*blind);
          vec3 warmth=mix(vec3(1.65,.63,.15),vec3(.71,.82,.88),smoothstep(.76,.97,variation));
          float inside=(.64+.36*recess)*(1.-.37*edge);
          emission+=warmth*shade*moduleColor.b*(.20+1.10*fract(variation*17.))*inside;
        }
      }
    }
    albedo*=.48+.52*smoothstep(.02,.35,tex.y);
  #endif
  vec3 car=wp-origin;
  vec3 local=vec3(dot(car,across),dot(car,up),dot(car,along));
  float incidence=max(0.,dot(n,-car)/max(.1,length(car)));
  #ifdef PINES
    incidence=.48;
  #endif
  float headlights=0.;
  if(local.z>.05 && local.z<78. && abs(local.x)<local.z*1.25){
    float strength=(beam(local,1.)+beam(local,-1.)) / (1.+dot(car,car)*.00225);
    float shading=.35+min(.78,incidence*2.);
    headlights=strength*shading*visibility()*(1.-smoothstep(54.,78.,local.z));
  }
  #if defined(FACADE)
    // The same beam catches a glancing reflection from a pane at close range.
    if(tex.y>0.)emission+=moduleColor.b*(headlights*.31*pow(incidence,12.));
  #elif !defined(TERRAIN) && !defined(PINES)
    if(paint.r>1.&&paint.r<2.&&abs(n.y)<.2){
      vec2 windowUV=vec2(wp.x+wp.z,wp.y);
      float grime=texture2D(noiseTex,windowUV*.72).g;
      float grate=smoothstep(.94,.992,abs(sin(windowUV.y*17.)));
      emission*=.52+.19*grime-.053*grate;
      emission+=headlights*pow(incidence,18.)*.43;
    }
  #endif
  vec3 traffic=wp-rival.xyz;
  if(dot(traffic,traffic)<2500.){
    vec2 ahead=vec2(sin(rival.w),-cos(rival.w));
    float f=dot(traffic.xz,ahead)-1.92;
    float side=dot(traffic.xz,vec2(-ahead.y,ahead.x));
    if(f>0. && abs(side)<f+1.){
      vec3 beamPos=vec3(side,traffic.y-.68,f);
      headlights+=.6*(beam(beamPos,1.)+beam(beamPos,-1.))*(1.-smoothstep(24.,46.,f))/(1.+f*f*.004);
    }
  }
  vec3 lighting=vec3(.006,.008,.013)*(.55+.45*max(n.y,0.)) +
                lamp+vec3(1.,.927,.797)*headlights;
  vec3 radiance=albedo*lighting+glitter*(lamp+headlights)+emission;
  #ifdef TERRAIN
    // Local projected contact, also visible from above and in both mirrors.
    vec2 footprint=max(abs(vec2(local.x,local.z+1.88))-vec2(.61,1.56),vec2(0.));
    radiance*=.23+.77*smoothstep(0.,.7,length(footprint));
  #endif
  float haze=1.-exp(-range*range*.000288);
  vec3 fog=vec3(.0031,.0045,.0074);
  vec3 color=mix(radiance/(1.+radiance),fog,haze);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`;

// A low winter cloud ceiling. Only the camera rotation enters the projection
// so each mirror sees the same sky without a moving seam over the roofs.
function winterSky(noise){
  const sky=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),new THREE.ShaderMaterial({
    uniforms:{noiseTex:{value:noise}},side:THREE.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:`
      uniform sampler2D noiseTex;
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=.082*d.xz/max(.14,d.y+.12);
        vec4 base=texture2D(noiseTex,uv);
        vec4 wisps=texture2D(noiseTex,uv.yx*2.73);
        float clouds=.52*base.r+.22*base.g+.18*wisps.r+.08*wisps.b;
        float silver=pow(max(0.,dot(d,vec3(-.413,.376,-.829))),6.);
        float lift=smoothstep(.00,.23,d.y);
        vec3 horizon=vec3(.0031,.0045,.0074);
        vec3 sky=mix(horizon,vec3(.0015,.0025,.005),lift);
        sky+=lift*vec3(.015,.026,.036)*(.25+.75*silver)*(.12+clouds*.8);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled=false;
  sky.renderOrder=1;
  return sky;
}
export function createLighting(scene,renderer,random,atlas) {
  const world=new THREE.Scene();
  scene.add(world);
  scene.background=new THREE.Color(0x090a0f);
  const shadow=new THREE.WebGLRenderTarget(1024,512,{depthTexture:new THREE.DepthTexture(1024,512)});
  const lightCamera=new THREE.PerspectiveCamera(64,2,.22,82);
  const depth=new THREE.MeshDepthMaterial({side:THREE.BackSide});
  const atlasTexture=facadeAtlas(),noise=snowNoise(random);
  scene.add(winterSky(noise));
  const uniforms={
    rival:{value:new THREE.Vector4(0,-1000,0,0)},
    origin:{value:lightCamera.position}, along:{value:new THREE.Vector3()},
    across:{value:new THREE.Vector3()}, up:{value:new THREE.Vector3()},
    lamps:{value:Array.from({length:6},()=>new THREE.Vector3(0,-1000,0))},
    lampRGB:{value:Array.from({length:6},()=>new THREE.Vector3())},
    atlasScale:{value:new THREE.Vector2(256/atlasTexture.image.width,256/atlasTexture.image.height)},
    modules:{value:atlasTexture},noiseTex:{value:noise},frostTex:{value:frostMaterial(noise)}, pineTex:{value:atlas}, depthTex:{value:shadow.depthTexture},
    pixel:{value:new THREE.Vector2(1/1024,1/512)}, caster:{value:new THREE.Matrix4()}
  };
  function material(defines) {
    return new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,defines,
      side:THREE.DoubleSide});
  }
  const trees=material({PINES:1}), ground=material({TERRAIN:1}), props=material({});
  const facade=material({FACADE:1});
  const hood=new THREE.Vector3();
  function update(s,lamps){
    const {x,y,z,heading,pitch=0,roll=0}=s;
    lightCamera.rotation.set(pitch,-heading,-roll,'YXZ');
    const along=uniforms.along.value.set(0,0,-1).applyQuaternion(lightCamera.quaternion);
    uniforms.across.value.set(1,0,0).applyQuaternion(lightCamera.quaternion);
    uniforms.up.value.set(0,1,0).applyQuaternion(lightCamera.quaternion);
    hood.set(x,y+.71,z).addScaledVector(along,1.88);
    lightCamera.position.copy(hood);
    lightCamera.updateMatrixWorld();
    uniforms.caster.value.multiplyMatrices(lightCamera.projectionMatrix,lightCamera.matrixWorldInverse);
    for(let i=0;i<6;i++){
      const target=uniforms.lamps.value[i];
      const color=uniforms.lampRGB.value[i];
      if(lamps[i]){
        target.copy(lamps[i]);
        if(lamps[i].tint)color.fromArray(lamps[i].tint);
        else color.set(1,.53,.20);
      }else{
        target.set(0,-1000,0);
        color.set(0,0,0);
      }
    }
    const old=renderer.getRenderTarget();
    world.overrideMaterial=depth;
    renderer.setRenderTarget(shadow);
    renderer.clear();
    renderer.render(world,lightCamera);
    world.overrideMaterial=null;
    renderer.setRenderTarget(old);
  }
  return {world,trees,ground,props,facade,update,rival:uniforms.rival.value};
}




