import {CatmullRomCurve3,Vector3 as V} from 'three';
import {height} from './layout.js';
import {stages} from './stages.js';

const {sin,cos,PI,abs,min,max,exp}=Math;
const clamp=x=>min(1,max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const rushSide=stage=>stages[stage].path?.[0][0]>0?-1:1;
const entryX=4.95;
export const boostPad=stage=>({x:entryX*rushSide(stage),z:17});

// Build a distance table once. The helix moves across by more than a
// road width so its entrance and exit never intersect at the bottom.
const points=[];
function section(coords){
 const curve=new CatmullRomCurve3(coords.map(p=>new V(...p)));
 curve.arcLengthDivisions=1600;
 const steps=Math.ceil(curve.getLength()*2);
 for(let i=points.length?1:0;i<=steps;i++)points.push(curve.getPointAt(i/steps))
}
section([[entryX,0,17],[9,.6,17],[23,6,17],[42,10,17],[56,11,21],[69,13,37],
 [68,15,55],[50,19,76],[49,18,91],[56,14,111],[49,10,126],[31,8,132],[15,8,132],[0,8,132]]);
const entry=points.length-1;
for(let i=1;i<=200;i++){
 const u=i/200,a=2*PI*u;
 points.push(new V(-15*sin(a),8+15*(1-cos(a)),132-12*smooth(u)))
}
const exit=points.length-1;
section([[0,8,120],[-17,8,120],[-34,10,117],[-48,14,104],[-49,17,87],
 [-39,18,72],[-12,12,60],[-2,8,48],[0,4,36],[0,.7,26],[0,0,21]]);
const last=points.length-1;
const distance=[0];
for(let i=1;i<=last;i++)distance.push(distance[i-1]+points[i].distanceTo(points[i-1]));
export const trackLength=distance[last],loopStart=distance[entry],loopEnd=distance[exit];
const tangent=(i,n=1)=>points[min(last,i+n)].clone().sub(points[max(0,i-n)]).normalize();
// Inward lean follows signed road curvature. In the loop, keep the
// transverse axis continuous even at the two vertical tangents.
const normals=points.map((_,i)=>{
 const f=tangent(i);
 if(i>=entry&&i<=exit){
  const a=2*PI*(i-entry)/(exit-entry);
  return new V(sin(a),cos(a),0)
 }
 const before=tangent(max(0,i-11),9),after=tangent(min(last,i+11),9);
 const bank=-.79*Math.tanh(2.2*(before.z*after.x-before.x*after.z));
 return new V().crossVectors(new V(-f.z,0,f.x),f).normalize().applyAxisAngle(f,bank)
});

export function roadFrame(d,side){
 d=min(trackLength,max(0,d));
 let lo=0,hi=last;
 while(hi-lo>1){
  const mid=(lo+hi)>>1;
  if(distance[mid]<=d)lo=mid;else hi=mid
 }
 const u=(d-distance[lo])/(distance[hi]-distance[lo]);
 const center=points[lo].clone().lerp(points[hi],u);
 const forward=tangent(lo).lerp(tangent(hi),u).normalize();
 const up=normals[lo].clone().lerp(normals[hi],u);
 center.x*=side;forward.x*=side;up.x*=side;
 const right=new V().crossVectors(forward,up).normalize();
 up.crossVectors(right,forward);
 const edge=min(d,trackLength-d);
 if(edge<18)center.y+=(height(center.x,center.z)+.14)*smooth(1-edge/18);
 return {center,forward,up,right}
}
export function roadPoint(frame,lane,lift=0){
 return frame.center.clone().addScaledVector(frame.right,lane).addScaledVector(frame.up,lift)
}

// Long centered runs alternate with trails on the high and low banks.
// No absolute cap on gold: each new pass re-seeds the outside lanes.
export function trailLane(index,stage,lap){
 const d=ringDistances[index];
 if(d>loopStart-12&&d<loopEnd+10)return 0;
 if(index<12)return 0;
 const group=Math.floor((index-4)/8);
 if(group%2===0)return 0;
 return ((group+1)/2+stage+lap)%2?2.1:-2.1
}
export const ringDistances=[];
for(let d=16;d<trackLength-14;d+=3.65)ringDistances.push(d);
export const ambush=[22,46,ringDistances.length-16];
export const rails=[53,loopStart-18,loopEnd+45];
export const goldTotal=s=>s.points+s.bonus;
// The bike is an island reward. A bonus streak never feeds its own unlock.
export const bikeUnlocked=s=>s.points>=2||s.kills>=1||s.laps>0;
export const canRide=s=>bikeUnlocked(s)&&!s.rush&&!s.player.jetpack&&!s.done&&!s.tuning;
export function enterRush(s,emit){
 if(!canRide(s))return false;
 const p=s.player,{x,z}=boostPad(s.stage);
 const targets=s.aliens.filter(a=>a.hp>0).slice(0,ambush.length).map(a=>a.id);
 s.rush={d:0,lane:0,lean:0,speed:8,chain:0,peak:0,collected:0,next:0,burst:0,brake:0,targets,
  returnTo:{x:p.x,z:p.z,angle:p.angle}};
 s.shots.length=0;s.shock=null;
 Object.assign(p,{x,z,y:height(x,z)+.14,vx:0,vy:0,vz:0,boost:0,surge:0,slash:0,slashTarget:null,aim:0,turn:0,air:false,jetJump:false,jumpBuffer:0,h:0,land:0,cool:0});
 emit('rush',p);return true
}
function finish(s,emit,early){
 const p=s.player,r=s.rush;
 s.rush=null;
 if(!early)s.laps++;
 const {x,z,angle}=r.returnTo;
 Object.assign(p,{x,y:height(x,z),z,vx:0,vy:0,vz:0,angle,thrust:0,
  move:0,immune:1.5,boost:0});
 if(r.collected>=20){
  p.hp=min(5,p.hp+1);p.power=6
 }
 emit('return',{...p,early,collected:r.collected,peak:r.peak})
}
export function runRush(s,dt,input,emit,defeat){
 const p=s.player,r=s.rush,side=rushSide(s.stage);
 r.brake=input.z>.72?r.brake+dt:0;
 if(r.brake>.5){finish(s,emit,true);return}
 const before=r.d;
 r.burst=max(0,r.burst-dt);
 if(input.jump&&r.burst===0){r.burst=.9;emit('boost',p)}
 const ramp=smooth(r.d/17),slow=smooth((trackLength-r.d)/30);
 const pace=(27+min(6,r.chain*.48)+(r.burst?9:0))*slow+9*(1-slow);
 r.speed+=(pace-r.speed)*(1-exp(-dt*(slow<1?6:3)));
 r.d=min(trackLength,r.d+r.speed*dt);
 if(rails.some(d=>before<d&&r.d>=d)){r.burst=1;emit('boost',p)}
 // Center the bike through the inversion so the lateral controls never
 // reverse or send them off the ring line during the camera pullback.
 const guide=smooth((r.d-loopStart+12)/10)*smooth((loopEnd+10-r.d)/10);
 const aim=min(1,max(-1,input.x))*2.42*ramp*slow*(1-guide);
 r.lane+=(aim-r.lane)*(1-exp(-dt*10));
 const frame=roadFrame(r.d,side),pos=roadPoint(frame,r.lane);
 // Look through the bend and lean toward the next lane. Keep the
 // wheels on the bank by rotating around the contact line, not the seat.
 const ahead=roadFrame(r.d+5,side).forward;
 const turn=ahead.dot(frame.right);
 const lean=Math.tanh(3.1*turn+.42*(aim-r.lane))*.5*ramp*slow;
 r.lean+=(lean-r.lean)*(1-exp(-dt*9));
 p.vx=(pos.x-p.x)/dt;p.vy=(pos.y-p.y)/dt;p.vz=(pos.z-p.z)/dt;
 p.x=pos.x;p.y=pos.y;p.z=pos.z;
 p.angle=Math.atan2(frame.forward.x,frame.forward.z);
 p.stride+=dt*(19+r.speed*.36);p.move=1;p.thrust=r.speed/44;
 p.boost=r.burst;
 // Consume crossings, not individual frames. Even a fast boost can't
 // skip a pickup or register a second hit on the same drone.
 while(r.next<ringDistances.length&&ringDistances[r.next]<=r.d+.55){
  const i=r.next++,lane=trailLane(i,s.stage,s.laps);
  if(abs(lane-r.lane)>1.28){r.chain=0;continue}
  s.bonus++;r.collected++;r.chain++;r.peak=max(r.peak,r.chain);
  const item=roadPoint(roadFrame(ringDistances[i],side),lane,1.22);
  emit('bonus',item);
  if(r.chain%10===0){r.burst=max(r.burst,.68);emit('boost',p)}
  const id=r.targets[ambush.indexOf(i)];
  if(id!==undefined&&s.aliens[id].hp){
   const e=s.aliens[id],home={x:e.x,y:e.y,z:e.z};
   Object.assign(e,{x:item.x,y:item.y-1.1,z:item.z});
   defeat(e);Object.assign(e,home);e.dead=1
  }
 }
 if(r.d>=trackLength)finish(s,emit,false)
}
