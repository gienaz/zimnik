import * as THREE from 'three';
import {createLighting} from './world/light.js';
import {treeAtlas} from './world/forest.js';
import {createNetwork} from './world/network.js'
import {createBlocks} from './world/blocks.js'
import {createRoadside} from './roadside.js'
import {createTrafficModel} from './trafficModels.js'
import {createBumps} from './world/infrastructure/bumps.js'

// Closed handling course retained only for physics regression tests.
// All distances in metres, s follows the centreline and offset is positive to the right.
const {sin, cos, abs, max, min, atan2, hypot, PI} = Math;
const clamp = x => min(1, max(0, x));
function smooth(a,b,x) {
  const t = clamp((x-a)/(b-a)); return t*t*(3-2*t);
}

export function createRoad() {
  const points = [[0,0],[0,-65],[-3,-113],[-24,-166],[-78,-216],[-96,-258],
    [-91,-311],[-127,-346],[-235,-363],[-304,-331],[-337,-277],
    [-340,-164],[-328,-85],[-274,-65],[-222,-101],[-180,-91],
    [-147,-46],[-122,29],[-69,77],[-19,72],[0,36]];
  const spline = new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,0,z)),true);
  spline.arcLengthDivisions = 6000;
  const length = spline.getLength();
  const count = Math.ceil(length/1.5), step = length/count;
  const segments = spline.getSpacedPoints(count).slice(0,count);
  for (let i=0; i<count; i++) {
    const a=segments[i], b=segments[(i+1)%count];
    a.dx=(b.x-a.x)/step; a.dz=(b.z-a.z)/step;
  }
  function nearest(x,z) {
    let best=Infinity, s=0;
    for(let i=0;i<count;i++){
      const p=segments[i], x0=x-p.x, z0=z-p.z;
      if(x0*x0+z0*z0>best+step*step+step*2*Math.sqrt(best))continue;
      const d=Math.max(0,min(step,x0*p.dx+z0*p.dz));
      const dx=x0-d*p.dx,dz=z0-d*p.dz,dist2=dx*dx+dz*dz;
      if(dist2<best){best=dist2;s=i*step+d;}
    }
    const p=at(s);
    p.dist=Math.sqrt(best);
    p.offset=(x-p.x)*p.rx+(z-p.z)*p.rz;
    return p;
  }
  function profile(s,d) {
    const phase = 2*PI*s/length;
    const lot = smooth(length-121,length-99,s)*smooth(length-38,length-60,s);
    const side=d<0?-1:1;
    const uneven=.26*sin(phase*25+side)+.12*sin(phase*67-side*2)+.082*sin(phase*143+side);
    const width = 5.4+lot*12+uneven;
    const edge = abs(d)-width;
    const drift = .59 + .16*sin(phase*12+d)+.14*sin(phase*42+d*.62)
      +.083*sin(phase*140+d*4)+.047*sin(phase*253+d*2.75)+.036*sin(phase*457-d*3);
    const bank = smooth(-.24,1.4+.15*sin(phase*82+d),edge)*smooth(5,1.6,edge);
    const height = .67*sin(phase*3)+.28*sin(phase*8)+.034*sin(phase*34)
      + .006*sin(phase*91+d*.47)+.003*sin(phase*173-d*.41)
      - min(.12,.004*d*d) + drift*bank + smooth(.3,3,edge)*.22;
    const ice = s>435 && s<480;
    return {height, edge, surface:edge>0?'deep':ice?'ice':'snow', ice, width};
  }
  function at(distance,offset=0) {
    const s = ((distance%length)+length)%length;
    const u=s/step, i=Math.min(count-1,Math.floor(u)), t=u-i;
    const p=segments[i], a=segments[(i+count-1)%count], b=segments[(i+1)%count];
    const heading=atan2(p.dx+a.dx*(1-t)+b.dx*t,-p.dz-a.dz*(1-t)-b.dz*t);
    const rx=cos(heading),rz=sin(heading);
    const x=p.x+t*step*p.dx+rx*offset,z=p.z+t*step*p.dz+rz*offset;
    return {x,y:profile(s,offset).height,z,heading,s,rx,rz};
  }
  function sample(x,z) {
    const {s,offset:d,rx,rz}=nearest(x,z);
    const {height,surface}=profile(s,d);
    const slope=(profile(s+.1,d).height-profile(s-.1,d).height)*5;
    const camber=(profile(s,d+.1).height-profile(s,d-.1).height)*5;
    const inv=1/hypot(slope,camber,1);
    return {height,surface,normal:{x:(-rx*camber-rz*slope)*inv,y:inv,z:(-rz*camber+rx*slope)*inv}};
  }
  return {length,at,nearest,sample,profile};
}

export function createWorld(scene,renderer){
  let seed=3177
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const network=createNetwork()
  const light=createLighting(scene,renderer,random,treeAtlas(random))
  const signs=createRoadside(scene,light,network,createTrafficModel)
  createBumps(scene,light,network)
  const blocks=createBlocks(scene,light,network)
  return {...network,rival:light.rival,...blocks,update(s,dt,time=0){
    signs(s,time)
    blocks.update(s,dt,time)
  }}
}
