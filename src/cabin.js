import {chaseCamera} from './orbit.js'
import * as THREE from 'three';
import {makeTrim} from './cabin/trim.js';
import {createSteering} from './cabin/azlk.js'
import {createCluster} from './cabin/tape.js'
import {workshop} from './cabin/workshop.js'
import {panel} from './cabin/panel.js'
import {interiorLight,upholstery} from './cabin/interior.js'
import {createPickup} from './pickup.js'
import {nightLighting} from './cabin/night.js'

const {min, max, exp} = Math;
const inspectionShift=.156;
const clamp = (v, limit) => min(limit, max(-limit, v));
const rubber = [.25,.24], dark = [.45,.34], dash = [.81,.66], leather = [.68,1.3];
const trim = [1.45,2.2], metal = [2.2,4], black = [.095,.23];

function group(parent,x,y,z,rx=0,ry=0,rz=0) {
  const g = new THREE.Group();
  g.position.set(x,y,z);
  g.rotation.set(rx,ry,rz);
  parent.add(g);
  return g;
}

function decal(parent,geo,x,y,z,texture,color=0xffffff) {
  const mat = new THREE.MeshBasicMaterial({map:texture, color, fog:false, toneMapped:false});
  const mesh = new THREE.Mesh(geo,mat);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

function cutout(w,h,r) {
  const s = new THREE.Shape();
  const x=w*.5, y=h*.5;
  s.moveTo(-x+r,-y);
  s.lineTo(x-r,-y); s.quadraticCurveTo(x,-y,x,-y+r);
  s.lineTo(x,y-r); s.quadraticCurveTo(x,y,x-r,y);
  s.lineTo(-x+r,y); s.quadraticCurveTo(-x,y,-x,y-r);
  s.lineTo(-x,-y+r); s.quadraticCurveTo(-x,-y,-x+r,-y);
  const geo = new THREE.ShapeGeometry(s);
  const uv = geo.attributes.uv;
  for(let i=0;i<uv.count;i++) uv.setXY(i,uv.getX(i)/w+.5,uv.getY(i)/h+.5);
  return geo;
}

function shell(original, tools, mirrors) {
  const liner=group(original,0,0,0);
  let root=liner;
  const {box,line} = tools;
  // Close the footwell behind the pedal box in first person only.
  box(root,.365,-.87,-1.15,1.66,.88,.043,.011,black);
  box(root,.365,-1.04,-.39,1.65,.06,1.56,.015,black);
  for(const side of [-1,1]){
    box(root,.365+side*.616,-.78,-.932,.281,.70,.294,.071,rubber);
    box(root,.365+side*.731,-.72,-.615,.094,.52,.66,.035,black);
  }
  // Local origins referenced to the driver's eyes. Car centreline is .365 m to the right.
  box(root,.365,.228,.60,1.58,.092,2.52,.04,dark);
  box(root,.365,.196,-.613,1.46,.054,.122,.022,rubber);
  for (const side of [-1,1]) {
    const x=.365+.775*side;
    const pillarX=.365+.738*side;
    box(root,pillarX,.008,-.833,.083,.083,.705,.024,dash,-.711,-.12*side);
    box(root,pillarX-.036*side,.009,-.838,.018,.061,.687,.008,rubber,-.711,-.12*side);
    box(root,pillarX+.022*side,.018,-.867,.044,.044,.703,.013,black,-.711,-.12*side);
    box(root,x-.058*side,.196,.366,.102,.079,2.07,.021,dash);
    box(root,x-.049*side,.156,.255,.063,.018,1.80,.006,rubber);
    box(root,x,.003,.224,.084,.540,.114,.023,dash,-.11,0,.16*side);
    box(root,x,-.204,.24,.099,.044,2.54,.016,leather);
    box(root,x,-.515,.24,.107,.58,2.54,.042,dash);
    box(root,x-.008*side,-.229,.24,.096,.009,2.5,.004,rubber);
    box(root,x-.050*side,-.268,.24,.027,.034,2.4,.006,dark);
    box(root,x-.059*side,-.255,.24,.014,.002,2.4,.0008,trim);
    box(root,x-.068*side,-.376,-.439,.03,.069,.217,.012,rubber);
    box(root,x-.083*side,-.364,-.423,.018,.022,.14,.007,trim);
    box(root,x-.072*side,-.51,-.178,.127,.077,.723,.028,leather);
    box(root,x-.101*side,-.449,-.363,.064,.076,.068,.018,leather,-.43);
    box(root,x-.381*side,.178,-.523,.521,.048,.18,.017,dark,.13);
    box(root,x-.381*side,.152,-.520,.197,.013,.125,.005,rubber,.13);
    box(root,x-.383*side,.145,-.512,.177,.004,.103,.001,dark,.13);
  }
  root=original;
  // Mirrors are live render targets; their housing and mounting foot remain opaque.
  function mirror(parent,tex,w,h,r) {
    box(parent,0,0,-.024,w+.018,h+.016,.046,r+.002,dark);
    box(parent,0,0,-.004,w+.006,h+.006,.010,.004,rubber);
    decal(parent,cutout(w,h,r),0,0,.0017,tex,0xe5e5e7);
  }
  const rear = group(root,.341,.118,-.673,.098,-.14);
  mirror(rear,mirrors.rear,.231,.055,.009);
  box(rear,.012,-.037,-.012,.041,.012,.019,.003,dark);
  line(root,[.342,.139,-.68],[.36,.179,-.644],.012,dark);
  box(root,.363,.172,-.658,.078,.042,.068,.013,rubber);
  const left = group(liner,-.538,-.114,-.799,.081,.38);
  mirror(left,mirrors.left,.171,.093,.015);
  box(liner,-.465,-.172,-.816,.142,.042,.099,.012,dark,0,-.22);
  box(liner,-.426,-.151,-.864,.036,.115,.155,.012,rubber,.34);
  return liner;
}

function wiperAssembly(root, liner, {line,box}) {
  const wipers = [];
  const mount = group(root,0,0,0);
  for(const x of [.285,.96]) {
    const pivot = group(mount,x,-.141,-1.09,.87);
    line(liner,[x,-.171,-1.068],[x,-.141,-1.09],.009,rubber);
    box(liner,x,-.16,-1.075,.048,.014,.037,.006,black);
    const arm = group(pivot,0,0,0);
    line(arm,[0,0,0],[-.181,.014,0],.0046,rubber);
    line(arm,[-.181,.014,0],[-.342,.009,0],.0039,dark);
    box(arm,-.04,.003,0,.088,.015,.014,.004,rubber);
    box(arm,-.347,0,0,.477,.008,.01,.002,rubber);
    box(arm,-.347,.007,0,.095,.009,.011,.003,dark);
    box(arm,0,0,-.006,.029,.03,.018,.006,black);
    box(arm,0,0,.004,.016,.016,.007,.003,metal);
    for(const i of [-1,1]) {
      line(arm,[-.347,.011,0],[-.347+i*.172,.004,0],.0026,dark);
      line(arm,[-.347+i*.099,.008,0],[-.347+i*.222,.003,0],.00155,trim);
    }
    wipers.push(arm);
  }
  return (s,view) => {

    mount.scale.set(1/root.scale.x,1,1/root.scale.z);
    mount.position.x=.365*(1-mount.scale.x);
    mount.position.z=view.mode===3?-inspectionShift*mount.scale.z:0;
    for(const arm of wipers) {
      const outer=view.mode===3, passenger=arm===wipers[1];
      arm.parent.position.x=passenger?(outer?.922:.96):.285;
      arm.scale.x=outer?.87:1;
      arm.parent.position.y=view.mode===3?-.199:-.141;
      arm.parent.position.z=view.mode===3?-.766:-1.09;
      arm.rotation.z = -.035-1.26*view.wiper;
    }
  };
}

export function createCabin(scene,camera,mirrors,world) {
  const root = group(scene,0,0,0);
  const tools = makeTrim();
  const liner=shell(root,tools,mirrors);
  const dials=createCluster(root);
  const steering=createSteering(root);
  const build=workshop(root);
  const updateRadio=panel(build);
  upholstery(build);
  build.bake();
  const moving=wiperAssembly(root,liner,tools);
  const lighting=interiorLight(scene);
  const exterior=group(scene,0,0,0);
  const wheels=createPickup(exterior);
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.65,5.37),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,
    vertexShader:'varying vec2 p; void main(){ p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`varying vec2 p; void main(){
      float d=length(pow(abs(p),vec2(3.)));
      vec2 contact=(abs(p)*vec2(1.325,2.685)-vec2(.635,1.2))/vec2(.215,.345);
      float a=.86*(1.-smoothstep(.08,.88,d));
      gl_FragColor=vec4(.004,.004,.006,mix(a,.99,exp(-dot(contact,contact)*1.56)));
    }`
  }));
  shadow.rotation.x=-Math.PI/2;
  shadow.position.y=.029;
  exterior.add(shadow);
  tools.bake();
  const night=nightLighting(root);
  tools.bindLighting(night.uniforms);

  const offset = new THREE.Vector3(), head = new THREE.Quaternion();
  const look = new THREE.Euler(0,0,0,'YXZ');
  const follow=chaseCamera(camera,world);
  let longitudinal=0, lateral=0, lag=0;
  function update(s,dt,view) {
    root.position.set(s.x,s.y,s.z);
    root.rotation.set(s.pitch,-s.heading,-s.roll,'YXZ');
    // First-person dash has overdraw behind the A-pillars. Fit that margin
    // inside the sheet metal for inspection, keeping the wiper pivots fixed.
    if(view.mode===3)root.scale.set(.805,1,.681);
    else root.scale.set(1,1,1);
    offset.set(-.365*root.scale.x,1.24,view.mode===3?inspectionShift:0).applyQuaternion(root.quaternion);
    root.position.add(offset);
    exterior.visible=view.mode===3;
    liner.visible=!exterior.visible;
    exterior.position.set(s.x,s.y,s.z);
    exterior.quaternion.copy(root.quaternion);
    wheels(s,dt,view);
    steering(s,dt,view);
    dials(s,dt,view);
    lighting(root,view);
    moving(s,view);
    updateRadio(view);
    root.updateMatrixWorld(true);
    if(exterior.visible){
      follow(s,view.orbit,dt);
      night.update(camera,view.lamps,true);
      return;
    }

    const response = 1-exp(-10*dt);
    longitudinal += (clamp(s.ax,8)-longitudinal)*response;
    lateral += (clamp(s.ay,8)-lateral)*response;
    lag += (clamp(s.yawRate,.88)-lag)*(1-exp(-7*dt));
    if (!view.motion) longitudinal=lateral=lag=0;
    look.set(-.082+view.pitch+longitudinal*.0028,-view.yaw+lag*.039,lateral*.0033);
    camera.quaternion.copy(root.quaternion).multiply(head.setFromEuler(look));
    offset.set(-.0038*lateral,0,.0034*longitudinal).applyQuaternion(root.quaternion);
    camera.position.copy(root.position).add(offset);
    camera.updateMatrixWorld();
    night.update(camera,view.lamps,false);
  }
  return {root,update,exterior,gauges:dials.gauges};
}

